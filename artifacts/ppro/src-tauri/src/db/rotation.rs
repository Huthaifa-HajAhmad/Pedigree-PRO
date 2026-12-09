// Key rotation: gives the database a new master secret, re-keys the database with it,
// and re-keys the backup copies that still use the old key.
use super::device::get_or_create_device_id;
use super::key_storage::{derive_key, random_secret, KEY_FILE, KEY_LEN};
use crate::key_file::{read_key_file, write_key_file};
use base64::Engine;
use rusqlite::Connection;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Rotates the database key. The new secret is stored before the database is re-keyed, and
/// a failed re-key puts the old secret back.
pub fn rotate_encryption_key(app: &tauri::AppHandle, conn: &Connection) -> Result<(), String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let key_path = app_dir.join(KEY_FILE);

    // The KDF salt must be the same value `init_db` derives when it opens the
    // database. `app_preferences` can still hold a device_id from an older
    // schema (multiple rows, `LIMIT 1` may pick a stale one), which would rekey
    // the file with a different salt and make it unopenable on the next launch.
    // Deriving it from the database path is authoritative.
    let db_path = app_dir.join("data.db");
    let device_id = get_or_create_device_id(&db_path)?;

    let new_secret = random_secret();
    let derived_key = derive_key(&new_secret, &device_id);
    let new_secret_b64 = base64::engine::general_purpose::STANDARD.encode(&new_secret);

    // Capture the secret currently in use so a failed rekey can be rolled back.
    let keychain_secret = keyring::Entry::new("org.pedigreepro.app", "db_master_secret")
        .ok()
        .and_then(|entry| entry.get_password().ok());
    let previous_secret_b64 = current_secret_b64(keychain_secret, &key_path)?;

    // Persist the new secret *before* rekeying. Rekeying first and then failing to
    // store the key would leave the file encrypted with a key nobody holds.
    let keychain_saved = persist_new_secret(&new_secret_b64, &key_path)?;

    if let Err(rekey_err) = ppro_database::rekey(conn, &derived_key) {
        // Restore the previous secret so the still-old-encrypted database remains
        // openable, then report the failure.
        if let Some(previous) = previous_secret_b64.as_deref() {
            restore_previous_secret(previous, keychain_saved, &key_path);
        }
        return Err(format!("Failed to rekey database: {}", rekey_err));
    }

    // Local backups are copies of the database encrypted with the previous key.
    // Rekey them as well, otherwise rotation silently turns every stored backup
    // into a file the app can no longer restore while still listing it.
    if let Some(previous_b64) = previous_secret_b64.as_deref() {
        rekey_backups_from_previous(&app_dir, previous_b64, &device_id, &derived_key);
    }

    Ok(())
}

/// Re-keys the local backups that still use the previous secret. A previous secret that
/// cannot be decoded leaves the backups as they are.
fn rekey_backups_from_previous(
    app_dir: &Path,
    previous_b64: &str,
    device_id: &str,
    new_key: &[u8; KEY_LEN],
) {
    let Ok(previous_secret) = base64::engine::general_purpose::STANDARD.decode(previous_b64.trim()) else {
        return;
    };
    let previous_key = derive_key(&previous_secret, device_id);
    rekey_local_backups(app_dir, &previous_key, new_key);
}

/// The master secret in use now, as stored text. The keychain is checked first, then the key file.
/// A key file that exists but cannot be read is an error. Rotation must stop then, because it
/// would otherwise store a new key over a key it cannot see.
fn current_secret_b64(keychain_secret: Option<String>, key_path: &Path) -> Result<Option<String>, String> {
    match keychain_secret {
        Some(secret) => Ok(Some(secret)),
        None => read_key_file(key_path),
    }
}

/// Stores the new secret in the keychain, or in the key file when the keychain refuses.
/// Returns true when the keychain took it.
fn persist_new_secret(new_secret_b64: &str, key_path: &Path) -> Result<bool, String> {
    let mut keychain_saved = false;
    if let Ok(entry) = keyring::Entry::new("org.pedigreepro.app", "db_master_secret") {
        if entry.set_password(new_secret_b64).is_ok() {
            keychain_saved = true;
        } else {
            eprintln!("WARNING: Failed to update master secret in OS keychain.");
        }
    }

    if !keychain_saved {
        eprintln!("WARNING: Falling back to file storage for master secret.");
        write_key_file(key_path, new_secret_b64)?;
    } else if key_path.exists() {
        // Keychain succeeded; a stale plaintext key file must not linger.
        let _ = fs::remove_file(key_path);
    }
    Ok(keychain_saved)
}

/// Puts the previous secret back where it was stored, after a failed re-key.
fn restore_previous_secret(previous: &str, keychain_saved: bool, key_path: &Path) {
    if keychain_saved {
        if let Ok(entry) = keyring::Entry::new("org.pedigreepro.app", "db_master_secret") {
            let _ = entry.set_password(previous);
        }
    } else {
        let _ = write_key_file(key_path, previous);
    }
}

/// Re-encrypts backup copies with `new_key`.
///
/// Backup files are full database copies, so they carry the encryption key of the
/// moment they were written. Anything that does not open with `old_key` predates
/// that key and is reported: it can no longer be restored and the user needs to
/// know before relying on it.
fn rekey_local_backups(
    app_dir: &std::path::Path,
    old_key: &[u8; KEY_LEN],
    new_key: &[u8; KEY_LEN],
) {
    for path in backup_candidates(app_dir) {
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        if !name.ends_with(".db") {
            continue;
        }
        match ppro_database::open_encrypted(&path, old_key) {
            Ok(conn) => {
                if let Err(e) = ppro_database::rekey(&conn, new_key) {
                    eprintln!("WARNING: Failed to rekey backup {}: {}", name, e);
                }
            }
            Err(_) => eprintln!(
                "WARNING: Backup {} is encrypted with an older key and cannot be rekeyed",
                name
            ),
        }
    }
}

/// The files that may be backups: everything in the `backups` folder, plus the
/// `data_backup_*` and `data_pre_restore_*` files in the app folder.
fn backup_candidates(app_dir: &Path) -> Vec<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(entries) = fs::read_dir(app_dir.join("backups")) {
        candidates.extend(entries.flatten().map(|entry| entry.path()));
    }
    if let Ok(entries) = fs::read_dir(app_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with("data_backup_") || name.starts_with("data_pre_restore_") {
                candidates.push(entry.path());
            }
        }
    }
    candidates
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::backup::backup_opens_with;
    use crate::db::test_support::scratch_dir;

    /// Writes a small encrypted database holding one marker row, so a test can check
    /// that the data survives a re-key.
    fn write_encrypted_marker_db(path: &std::path::Path, key: &[u8; KEY_LEN]) {
        let conn = ppro_database::open_encrypted(path, key).expect("create encrypted db");
        conn.execute_batch("CREATE TABLE marker (value TEXT); INSERT INTO marker VALUES ('kept');")
            .expect("write marker row");
    }

    #[test]
    fn rotation_stops_when_the_key_file_exists_but_cannot_be_read() {
        let dir = scratch_dir();
        let unreadable_key_file = dir.join(KEY_FILE);
        // A folder where the key file should be: it exists, but it cannot be read as text.
        fs::create_dir_all(&unreadable_key_file).unwrap();

        assert!(current_secret_b64(None, &unreadable_key_file).is_err());
        assert_eq!(
            current_secret_b64(Some("keychain-secret".to_string()), &unreadable_key_file),
            Ok(Some("keychain-secret".to_string()))
        );
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn backups_and_safety_copies_are_rekeyed_so_they_open_with_the_new_key() {
        let dir = scratch_dir();
        let old_key = [7u8; KEY_LEN];
        let new_key = [9u8; KEY_LEN];
        let in_backups = dir.join("backups").join("data_backup_20000101_000001.db");
        let safety_copy = dir.join("data_pre_restore_20000101_000002.db");
        fs::create_dir_all(in_backups.parent().unwrap()).unwrap();
        write_encrypted_marker_db(&in_backups, &old_key);
        write_encrypted_marker_db(&safety_copy, &old_key);

        rekey_local_backups(&dir, &old_key, &new_key);

        for copy in [&in_backups, &safety_copy] {
            assert!(backup_opens_with(copy, &new_key).is_ok(), "{} should open with the new key", copy.display());
            assert!(backup_opens_with(copy, &old_key).is_err(), "{} should no longer open with the old key", copy.display());
            let conn = ppro_database::open_encrypted(copy, &new_key).unwrap();
            let value: String = conn.query_row("SELECT value FROM marker", [], |row| row.get(0)).unwrap();
            assert_eq!(value, "kept");
        }
        fs::remove_dir_all(&dir).unwrap();
    }
}
