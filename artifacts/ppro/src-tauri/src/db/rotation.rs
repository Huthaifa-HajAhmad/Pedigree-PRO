// Key rotation: gives the database a new master secret, re-keys the database with it,
// and re-keys the backup copies that still use the old key.
use super::device::get_or_create_device_id;
use super::key_recovery::discard_pending_key;
use super::key_storage::{derive_key, random_secret, save_master_secret, KEY_FILE, KEY_LEN, PENDING_KEY_FILE};
use super::keychain::{read_os_keychain, write_os_keychain, Keychain};
use crate::key_file::{read_key_file, write_key_file};
use base64::Engine;
use rusqlite::Connection;
use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Rotates the database key. The new secret is kept in the pending key file before the database
/// is re-keyed, so a crash at any step leaves a key that opens the database.
pub fn rotate_encryption_key(app: &tauri::AppHandle, conn: &Connection) -> Result<(), String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    let keychain = Keychain { current: read_os_keychain(), write: &write_os_keychain };
    rotate_in(&app_dir, conn, &keychain)
}

/// The rotation steps, in an order that a crash cannot leave the database unopenable:
/// 1. write the new secret to the pending file. The old key and the database are untouched.
/// 2. re-key the database. If this fails, the pending file is removed and the old key still works.
/// 3. re-key the local backups, so they follow the database to the new key.
/// 4. save the new secret to the keychain or the key file. If this fails, the pending file stays,
///    and the next start opens the database with it.
/// 5. remove the pending file.
fn rotate_in(app_dir: &Path, conn: &Connection, keychain: &Keychain) -> Result<(), String> {
    let key_path = app_dir.join(KEY_FILE);
    let pending_path = app_dir.join(PENDING_KEY_FILE);

    // The KDF salt must be the same value `init_db` derives when it opens the
    // database. `app_preferences` can still hold a device_id from an older
    // schema (multiple rows, `LIMIT 1` may pick a stale one), which would rekey
    // the file with a different salt and make it unopenable on the next launch.
    // Deriving it from the database path is authoritative.
    let device_id = get_or_create_device_id(&app_dir.join("data.db"))?;

    let new_secret = random_secret();
    let derived_key = derive_key(&new_secret, &device_id);
    let new_secret_b64 = base64::engine::general_purpose::STANDARD.encode(&new_secret);
    let previous_secret_b64 = current_secret_b64(keychain.current.clone(), &key_path)?;

    write_key_file(&pending_path, &new_secret_b64)?;

    if let Err(rekey_err) = ppro_database::rekey(conn, &derived_key) {
        discard_pending_key(&pending_path);
        return Err(format!("Failed to rekey database: {}", rekey_err));
    }

    // Local backups are copies of the database encrypted with the previous key.
    // Rekey them right after the database, before the new secret is saved. Then a failed
    // save leaves the database, the backups and the pending file all on the new key.
    // Without this, rotation would silently turn every stored backup into a file the
    // app can no longer restore while still listing it.
    if let Some(previous_b64) = previous_secret_b64.as_deref() {
        rekey_backups_from_previous(app_dir, previous_b64, &device_id, &derived_key);
    }

    save_master_secret(&new_secret_b64, &key_path, keychain).map_err(|e| {
        format!("The database was re-keyed, but the new key could not be saved. The next start will use it: {}", e)
    })?;
    discard_pending_key(&pending_path);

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
mod tests;
