// Backups: copies the encrypted database into the `backups` folder, checks that the copy opens,
// and keeps only the ten newest.
use super::key_storage::{derive_device_key, KEY_LEN};
use std::fs;
use std::path::Path;
use tauri::Manager;

/// Creates a timestamped backup of the database and returns its path.
pub fn backup_database(app: &tauri::AppHandle) -> Result<String, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;

    let db_path = app_dir.join("data.db");
    if !db_path.exists() {
        return Err("No database found to back up".to_string());
    }

    let backups_dir = app_dir.join("backups");
    fs::create_dir_all(&backups_dir)
        .map_err(|e| format!("Failed to create backups directory: {}", e))?;

    let timestamp = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let backup_name = format!("data_backup_{}.db", timestamp);
    let backup_path = backups_dir.join(&backup_name);

    fs::copy(&db_path, &backup_path)
        .map_err(|e| format!("Failed to copy database: {}", e))?;

    // A backup that cannot be reopened is not a backup. Verify the copy with the
    // key that will be used to restore it, and discard it on failure rather than
    // leaving a plausible-looking but useless file behind.
    let key = derive_device_key(&app_dir)?;
    if let Err(e) = backup_opens_with(&backup_path, &key) {
        let _ = fs::remove_file(&backup_path);
        return Err(format!(
            "Backup verification failed and the copy was discarded: {}",
            e
        ));
    }

    prune_old_backups(&backups_dir);

    Ok(backup_path.to_string_lossy().to_string())
}

/// Deletes all but the ten newest backup files in `backups_dir`.
fn prune_old_backups(backups_dir: &Path) {
    // Rolling retention: keep the 10 most recent backups
    if let Ok(entries) = fs::read_dir(backups_dir) {
        let mut backup_files: Vec<_> = entries
            .filter_map(|e| e.ok())
            .filter(|e| {
                let name = e.file_name().to_string_lossy().to_string();
                name.starts_with("data_backup_") && name.ends_with(".db")
            })
            .collect();
        backup_files.sort_by_key(|e| std::cmp::Reverse(e.file_name()));
        if backup_files.len() > 10 {
            for old_file in &backup_files[10..] {
                let _ = fs::remove_file(old_file.path());
            }
        }
    }
}

/// Opens a backup with `key` and confirms it holds a readable SQLite schema.
pub(super) fn backup_opens_with(path: &std::path::Path, key: &[u8; KEY_LEN]) -> Result<(), String> {
    let conn = ppro_database::open_encrypted(path, key)
        .map_err(|e| format!("failed to open backup: {}", e))?;
    conn.query_row("SELECT count(*) FROM sqlite_master;", [], |row| row.get::<_, i64>(0))
        .map(|_| ())
        .map_err(|e| format!("failed decryption or integrity check: {}", e))
}
