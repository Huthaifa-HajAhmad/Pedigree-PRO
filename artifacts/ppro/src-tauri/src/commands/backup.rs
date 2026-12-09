// Backup commands: back up the database, restore it, and list or restore safety snapshots.
use crate::records::SafetySnapshot;
use crate::AppState;
use tauri::State;

/// Creates a timestamped backup of the encrypted database file.
/// Returns the filesystem path to the backup.
#[tauri::command(rename_all = "snake_case")]
pub fn backup_database(app: tauri::AppHandle, state: State<AppState>) -> Result<String, String> {
    let db = state.lock_db()?;
    // Ensure all WAL changes are checkpointed to data.db before copying
    db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
        .map_err(|e| format!("Failed to checkpoint WAL before backup: {}", e))?;
    drop(db);
    crate::db::backup::backup_database(&app)
}

/// Restores the database from a backup file.
/// Creates a safety backup of the current database before overwriting.
#[tauri::command(rename_all = "snake_case")]
pub fn restore_database(app: tauri::AppHandle, state: State<AppState>, backup_path: String) -> Result<(), String> {
    // A raw lock, not lock_db: a restore must still run after a failed reopen so a retry can fix the session.
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let _ = db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    // Swap with an in-memory connection to release any OS file locks on data.db before file overwrite
    *db = rusqlite::Connection::open_in_memory().map_err(|e| e.to_string())?;

    // Whether or not the restore worked, the database must be reopened. Until it
    // is, the session only holds the empty placeholder above.
    let restore_result = crate::db::restore::restore_database(&app, &backup_path);
    match crate::db::init::init_db(&app, false) {
        Ok(reopened) => {
            *db = reopened;
            state.mark_available();
            restore_result
        }
        Err(reopen_err) => {
            // No database can be reached. Commands now stop with one clear message. The
            // placeholder is also read-only, so that nothing can write to it by accident.
            state.mark_unavailable(reopen_err.clone());
            db.execute_batch("PRAGMA query_only = ON;")
                .map_err(|e| e.to_string())?;
            Err(match restore_result {
                Ok(()) => format!(
                    "Restore completed but the database could not be reopened: {} — restart the app",
                    reopen_err
                ),
                Err(restore_err) => format!(
                    "{} (additionally, the existing database could not be reopened: {} — restart the app)",
                    restore_err, reopen_err
                ),
            })
        }
    }
}

/// Retrieves list of available pre-restore safety snapshots.
#[tauri::command(rename_all = "snake_case")]
pub fn get_safety_snapshots(app: tauri::AppHandle) -> Result<Vec<SafetySnapshot>, String> {
    crate::db::snapshots::list_safety_snapshots(&app)
}

/// Restores database from a specific pre-restore safety snapshot.
#[tauri::command(rename_all = "snake_case")]
pub fn restore_safety_snapshot(app: tauri::AppHandle, state: State<AppState>, snapshot_id: String) -> Result<(), String> {
    restore_database(app, state, snapshot_id)
}
