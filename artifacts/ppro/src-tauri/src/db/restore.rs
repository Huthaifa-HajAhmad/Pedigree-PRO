// Restore: replaces the database with a backup file, after checking the backup opens and
// saving a safety copy of the current database.
use super::backup::backup_opens_with;
use super::key_storage::derive_device_key;
use super::snapshots::create_safety_snapshot;
use std::fs;
use tauri::Manager;

fn validate_backup_file(app: &tauri::AppHandle, backup_path: &str) -> Result<(), String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    let key = derive_device_key(&app_dir)?;
    backup_opens_with(std::path::Path::new(backup_path), &key).map_err(|e| {
        format!(
            "Invalid backup file: {} (corrupted, or encrypted with a different key)",
            e
        )
    })
}

pub fn restore_database(app: &tauri::AppHandle, backup_path: &str) -> Result<(), String> {
    crate::path_guard::validate_import_path(app, backup_path)?;

    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    if !std::path::Path::new(backup_path).exists() {
        return Err(format!("Backup file not found: {}", backup_path));
    }

    // Validate SQLCipher encrypted backup by attempting to decrypt/read sqlite_master
    validate_backup_file(app, backup_path)?;

    copy_backup_into_place(&app_dir, backup_path)
}

/// Keeps a safety copy of the current database, then puts the backup file in its place.
fn copy_backup_into_place(app_dir: &std::path::Path, backup_path: &str) -> Result<(), String> {
    let db_path = app_dir.join("data.db");
    if db_path.exists() {
        create_safety_snapshot(&db_path, app_dir)?;
    }

    // Remove old WAL/SHM to avoid state mismatch
    let wal_path = db_path.with_extension("db-wal");
    if wal_path.exists() {
        let _ = fs::remove_file(&wal_path);
    }
    let shm_path = db_path.with_extension("db-shm");
    if shm_path.exists() {
        let _ = fs::remove_file(&shm_path);
    }

    fs::copy(backup_path, &db_path)
        .map_err(|e| format!("Failed to restore database: {}", e))?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::test_support::scratch_dir;
    use std::path::PathBuf;

    #[test]
    fn a_backup_is_put_in_place_when_the_database_file_is_missing() {
        let app_dir = scratch_dir();
        let backup = app_dir.join("backup.db");
        fs::write(&backup, b"backup bytes").expect("write backup");

        copy_backup_into_place(&app_dir, backup.to_str().expect("utf-8 path")).expect("restore");

        assert_eq!(fs::read(app_dir.join("data.db")).expect("restored database"), b"backup bytes");
        fs::remove_dir_all(&app_dir).ok();
    }

    #[test]
    fn a_restore_keeps_a_safety_copy_of_the_database_it_replaces() {
        let app_dir = scratch_dir();
        fs::write(app_dir.join("data.db"), b"current database").expect("write database");
        let backup = app_dir.join("backup.db");
        fs::write(&backup, b"backup bytes").expect("write backup");

        copy_backup_into_place(&app_dir, backup.to_str().expect("utf-8 path")).expect("restore");

        assert_eq!(fs::read(app_dir.join("data.db")).expect("restored database"), b"backup bytes");
        let safety_copies: Vec<PathBuf> = fs::read_dir(&app_dir)
            .expect("list app folder")
            .flatten()
            .map(|entry| entry.path())
            .filter(|path| path.file_name().is_some_and(|n| n.to_string_lossy().starts_with("data_pre_restore_")))
            .collect();
        assert_eq!(safety_copies.len(), 1);
        assert_eq!(fs::read(&safety_copies[0]).expect("safety copy"), b"current database");
        fs::remove_dir_all(&app_dir).ok();
    }
}
