// Full wipe: deletes the database, its key file, backups, quarantined copies and the keychain secret.
use super::key_storage::KEY_FILE;
use keyring::Entry;
use std::fs;
use std::path::Path;

/// Deletes a file, treating "already gone" as success.
fn remove_file(path: &Path) -> Result<(), String> {
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("{}: {}", path.display(), e)),
    }
}

/// Deletes a directory tree, treating "already gone" as success.
fn remove_dir(path: &Path) -> Result<(), String> {
    match fs::remove_dir_all(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("{}: {}", path.display(), e)),
    }
}

/// Erases all local database data, backups and keychain secrets. Failures are collected and
/// reported together, so a partly erased device never looks fully erased.
pub fn wipe_all_database_data(app_dir: &Path) -> Result<(), String> {
    // Errors are collected rather than discarded: the caller reports success to
    // the clinician, and a partially erased device must never look like a
    // completed erasure.
    let mut failures: Vec<String> = Vec::new();
    delete_database_files(app_dir, &mut failures);
    delete_backups_and_quarantine(app_dir, &mut failures);
    delete_keychain_secret(&mut failures);

    if failures.is_empty() {
        Ok(())
    } else {
        Err(format!(
            "Some local data could not be erased: {}",
            failures.join("; ")
        ))
    }
}

/// Deletes data.db, its WAL and shared-memory side files, and the key file.
fn delete_database_files(app_dir: &Path, failures: &mut Vec<String>) {
    let db_path = app_dir.join("data.db");
    for path in [
        db_path.clone(),
        db_path.with_extension("db-wal"),
        db_path.with_extension("db-shm"),
        app_dir.join(KEY_FILE),
    ] {
        if let Err(e) = remove_file(&path) {
            failures.push(e);
        }
    }
}

/// Deletes the backups and quarantine folders, and any backup or pre-restore copy kept
/// directly in the app data folder.
fn delete_backups_and_quarantine(app_dir: &Path, failures: &mut Vec<String>) {
    for dir in [app_dir.join("backups"), app_dir.join("quarantine")] {
        if let Err(e) = remove_dir(&dir) {
            failures.push(e);
        }
    }

    if let Ok(entries) = fs::read_dir(app_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if let Some(file_name) = path.file_name().and_then(|n| n.to_str()) {
                if file_name.starts_with("data_backup_") || file_name.starts_with("data_pre_restore_") {
                    if let Err(e) = remove_file(&path) {
                        failures.push(e);
                    }
                }
            }
        }
    } else {
        failures.push(format!("could not list {}", app_dir.display()));
    }
}

/// Deletes the master secret from the OS keychain.
fn delete_keychain_secret(failures: &mut Vec<String>) {
    match Entry::new("org.pedigreepro.app", "db_master_secret") {
        Ok(entry) => match entry.delete_password() {
            Ok(()) => {}
            Err(keyring::Error::NoEntry) => {}
            Err(e) => failures.push(format!("keychain master secret: {}", e)),
        },
        Err(e) => failures.push(format!("keychain access: {}", e)),
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::db::test_support::scratch_dir;
    use rusqlite::Connection;

    /// Windows refuses to delete a file that an open connection holds. The erase therefore
    /// closes the connection before it deletes the file.
    #[test]
    fn an_open_connection_stops_the_database_file_from_being_deleted() {
        let app_dir = scratch_dir();
        let conn = Connection::open(app_dir.join("data.db")).expect("open database");
        conn.execute_batch("CREATE TABLE t (x INTEGER);").expect("write table");

        let mut failures = Vec::new();
        delete_database_files(&app_dir, &mut failures);
        assert!(!failures.is_empty(), "deleting an open database file should fail on Windows");

        drop(conn);
        let mut failures = Vec::new();
        delete_database_files(&app_dir, &mut failures);
        assert!(failures.is_empty(), "{failures:?}");
        assert!(!app_dir.join("data.db").exists());
        fs::remove_dir_all(&app_dir).ok();
    }
}
