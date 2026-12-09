// Recovery from an interrupted key rotation, and moving aside a key file that cannot be read.
use super::init::passes_integrity_check;
use super::key_storage::{alternate_master_secrets, derive_key, save_master_secret, KEY_FILE, PENDING_KEY_FILE};
use super::keychain::Keychain;
use crate::key_file::read_key_file;
use base64::Engine;
use rusqlite::Connection;
use std::fs;
use std::path::{Path, PathBuf};

/// The start of the name of a key file that could not be read and was moved aside. The app never
/// deletes these itself; a full wipe removes them.
pub(crate) const UNREADABLE_KEY_PREFIX: &str = "data.key.unreadable-";

/// Tries the other stored secrets when the primary secret does not open the database. The first
/// that opens it is saved as the primary secret, and the pending key file is removed once that
/// save succeeds. A failed save keeps the pending file, so the next start can try again.
pub(super) fn open_with_alternate_secret(
    app_dir: &Path,
    primary: &[u8],
    device_id: &str,
    keychain: &Keychain,
) -> Option<Connection> {
    let db_path = app_dir.join("data.db");
    let key_path = app_dir.join(KEY_FILE);
    let pending_path = app_dir.join(PENDING_KEY_FILE);
    for alternate in alternate_master_secrets(primary, keychain, &key_path, &pending_path) {
        let Ok(conn) = ppro_database::open_encrypted(&db_path, &derive_key(&alternate, device_id)) else {
            continue;
        };
        if !passes_integrity_check(&conn) {
            continue;
        }
        // The working secret becomes the primary one. The pending file may be the only copy of
        // its key, so it is removed only after that save succeeds.
        let alternate_b64 = base64::engine::general_purpose::STANDARD.encode(&alternate);
        match save_master_secret(&alternate_b64, &key_path, keychain) {
            Ok(()) => discard_pending_key(&pending_path),
            Err(err) => eprintln!("WARNING: Could not save the working database key: {}", err),
        }
        return Some(conn);
    }
    None
}

/// Removes the pending key file. Other failures are ignored: a leftover file is removed on a
/// later start, and a file that is already gone is not an error.
pub(super) fn discard_pending_key(pending_path: &Path) {
    let _ = fs::remove_file(pending_path);
}

/// Moves a key file that exists but cannot be read out of the way, so that a fresh start can
/// make a new key. Refused while a database exists, because the key may be the only key that
/// opens it. Nothing is deleted: the file is renamed with a UTC timestamp in its name.
pub(super) fn move_unreadable_key_aside(app_dir: &Path) -> Result<(), String> {
    if app_dir.join("data.db").exists() {
        return Err("A database exists, so the key file was left in place.".to_string());
    }
    let key_path = app_dir.join(KEY_FILE);
    if read_key_file(&key_path).is_ok() {
        return Ok(());
    }
    let stamp = chrono::Utc::now().format("%Y%m%d_%H%M%S_%3f").to_string();
    let target = next_free_path(app_dir, &format!("{UNREADABLE_KEY_PREFIX}{stamp}"));
    fs::rename(&key_path, &target).map_err(|e| {
        format!("The unreadable key file could not be moved aside, so it was left in place: {}", e)
    })
}

/// `base` inside `dir`, or `base-2`, `base-3` and so on when the name is taken.
fn next_free_path(dir: &Path, base: &str) -> PathBuf {
    let mut candidate = dir.join(base);
    let mut number = 2;
    while candidate.exists() {
        candidate = dir.join(format!("{base}-{number}"));
        number += 1;
    }
    candidate
}

#[cfg(test)]
mod tests {
    use super::super::init::open_with_secret;
    use super::*;
    use crate::db::device::get_or_create_device_id;
    use crate::db::test_support::scratch_dir;
    use crate::key_file::write_key_file;
    use base64::Engine;
    use std::cell::RefCell;
    use std::fs;

    fn b64(secret: &[u8]) -> String {
        base64::engine::general_purpose::STANDARD.encode(secret)
    }

    /// Writes an encrypted database at `app_dir/data.db` that opens with `secret`, holding one marker row.
    fn write_database_for(app_dir: &Path, secret: &[u8]) {
        let db_path = app_dir.join("data.db");
        let device_id = get_or_create_device_id(&db_path).unwrap();
        let conn = ppro_database::open_encrypted(&db_path, &derive_key(secret, &device_id)).unwrap();
        conn.execute_batch("CREATE TABLE marker (value TEXT); INSERT INTO marker VALUES ('kept');")
            .unwrap();
    }

    fn marker_value(conn: &Connection) -> String {
        conn.query_row("SELECT value FROM marker", [], |row| row.get(0)).unwrap()
    }

    /// A key file the app cannot read: on Windows a protected blob that will not unprotect, and
    /// elsewhere a folder, which cannot be read as text.
    fn write_unreadable_key(key_path: &Path) {
        #[cfg(windows)]
        fs::write(key_path, "PPRO-DPAPI-V1:AAAA").unwrap();
        #[cfg(not(windows))]
        fs::create_dir(key_path).unwrap();
    }

    #[test]
    fn startup_recovers_from_pending_key_after_rekey_crash() {
        let app_dir = scratch_dir();
        let old_secret = b"old-master-secret";
        let new_secret = b"new-master-secret";
        // The database was re-keyed, but the app stopped before it saved the new secret.
        write_database_for(&app_dir, new_secret);
        write_key_file(&app_dir.join(PENDING_KEY_FILE), &b64(new_secret)).unwrap();
        let saved = RefCell::new(Vec::new());
        let record = |secret: &str| {
            saved.borrow_mut().push(secret.to_string());
            true
        };
        let keychain = Keychain { current: Some(b64(old_secret)), write: &record };

        let conn = open_with_secret(&app_dir, old_secret, &keychain).expect("the pending key opens the database");

        assert_eq!(marker_value(&conn), "kept");
        assert_eq!(*saved.borrow(), vec![b64(new_secret)], "the new secret becomes the primary secret");
        assert!(!app_dir.join(PENDING_KEY_FILE).exists());
        drop(conn);
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn startup_cleans_stale_pending_key_when_primary_opens() {
        let app_dir = scratch_dir();
        let secret = b"current-master-secret";
        write_database_for(&app_dir, secret);
        // A rotation that never re-keyed the database: its pending secret is not needed.
        write_key_file(&app_dir.join(PENDING_KEY_FILE), &b64(b"never-used-secret")).unwrap();
        let saved = RefCell::new(Vec::new());
        let record = |secret: &str| {
            saved.borrow_mut().push(secret.to_string());
            true
        };
        let keychain = Keychain { current: Some(b64(secret)), write: &record };

        let conn = open_with_secret(&app_dir, secret, &keychain).expect("the primary key opens the database");

        assert!(!app_dir.join(PENDING_KEY_FILE).exists());
        assert!(saved.borrow().is_empty(), "the keychain is not written when the primary key works");
        drop(conn);
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn move_unreadable_key_aside_refuses_when_database_exists_and_keeps_readable_key() {
        let app_dir = scratch_dir();
        let key_path = app_dir.join(KEY_FILE);
        write_key_file(&key_path, &b64(b"secret")).unwrap();
        fs::write(app_dir.join("data.db"), b"database").unwrap();

        assert!(move_unreadable_key_aside(&app_dir).is_err());

        assert_eq!(read_key_file(&key_path).unwrap().as_deref().map(str::trim), Some(b64(b"secret").as_str()));
        fs::remove_dir_all(&app_dir).unwrap();
    }

    #[test]
    fn an_unreadable_key_file_is_moved_aside_before_a_fresh_start() {
        let app_dir = scratch_dir();
        let key_path = app_dir.join(KEY_FILE);
        write_unreadable_key(&key_path);

        move_unreadable_key_aside(&app_dir).expect("the unreadable key file is moved aside");

        assert!(!key_path.exists());
        let moved: Vec<PathBuf> = fs::read_dir(&app_dir)
            .unwrap()
            .flatten()
            .map(|entry| entry.path())
            .filter(|path| path.file_name().unwrap().to_string_lossy().starts_with(UNREADABLE_KEY_PREFIX))
            .collect();
        assert_eq!(moved.len(), 1, "exactly one moved copy");
        #[cfg(windows)]
        assert_eq!(fs::read_to_string(&moved[0]).unwrap(), "PPRO-DPAPI-V1:AAAA");
        #[cfg(not(windows))]
        assert!(moved[0].is_dir());
        assert_eq!(
            super::super::key_storage::secret_from_key_file(&key_path, false).unwrap(),
            None,
            "a fresh start finds no key and may make one"
        );
        fs::remove_dir_all(&app_dir).unwrap();
    }

    #[test]
    fn a_moved_aside_name_that_is_taken_gets_a_numeric_suffix() {
        let dir = scratch_dir();
        fs::write(dir.join("data.key.unreadable-1"), b"first").unwrap();

        assert_eq!(next_free_path(&dir, "data.key.unreadable-1"), dir.join("data.key.unreadable-1-2"));
        fs::remove_dir_all(&dir).unwrap();
    }
}
