// Maintenance commands: rotate the database key, report key storage, and wipe all local data.
use super::profiles::get_profile_keyring_entry;
use crate::db::key_storage::KEY_FILE;
use crate::AppState;
use tauri::State;

/// Reports whether the database key sits in the key file because the OS
/// keychain holds no entry for it. The UI uses this to warn users on systems that
/// have no secret service (for example some Linux desktops).
#[tauri::command(rename_all = "snake_case")]
pub fn get_key_storage_fallback(app: tauri::AppHandle, state: State<AppState>) -> Result<bool, String> {
    use tauri::Manager;
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to get app data dir: {}", e))?;
    let keychain_has_secret = keyring::Entry::new("org.pedigreepro.app", "db_master_secret")
        .ok()
        .and_then(|entry| entry.get_password().ok())
        .is_some();
    let db_key_in_file = !keychain_has_secret && app_dir.join(KEY_FILE).exists();
    // A profile key kept in the database is also a fallback, because the keychain did not take it.
    let db = state.lock_db()?;
    let profile_key_in_db = crate::profile_key_store::any_fallback_key(&db)?;
    Ok(db_key_in_file || profile_key_in_db)
}

/// Rotates the SQLCipher encryption key.
///
/// Generates a new master secret, re-encrypts the database with it,
/// and stores the new secret in the OS keychain.
/// This should be done periodically for security hygiene.
#[tauri::command(rename_all = "snake_case")]
pub fn rotate_key(app: tauri::AppHandle, state: State<AppState>) -> Result<(), String> {
    let db = state.lock_db()?;
    crate::db::rotation::rotate_encryption_key(&app, &db)
}

/// Permanently wipes all client-side database data, backups, and keychain secrets on desktop.
#[tauri::command(rename_all = "snake_case")]
pub fn wipe_all_data(app: tauri::AppHandle, state: State<AppState>) -> Result<(), String> {
    use tauri::Manager;
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {}", e))?;

    // A raw lock, not lock_db: wiping is the way out after a failed reopen, so it must still run.
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let _ = db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");

    // Also delete all stored profile keys in keychain
    let profiles: Vec<String> = db
        .prepare("SELECT id FROM local_profiles")
        .and_then(|mut stmt| {
            stmt.query_map([], |row| row.get(0))
                .map(|rows| rows.filter_map(|r| r.ok()).collect())
        })
        .unwrap_or_default();

    for pid in profiles {
        if let Ok(entry) = get_profile_keyring_entry(&pid) {
            let _ = entry.delete_password();
        }
    }

    // Windows cannot delete a file that an open connection still holds, so the connection is
    // closed first. The session then holds only the read-only placeholder.
    *db = crate::placeholder_connection()?;

    let erased = crate::db::wipe::wipe_all_database_data(&app_dir)
        .and_then(|()| crate::db::init::init_db(&app, true).map_err(String::from));
    match erased {
        Ok(new_conn) => {
            *db = new_conn;
            state.mark_available();
            Ok(())
        }
        Err(message) => {
            state.mark_unavailable(crate::db::init::StartupError::open_failed(message.clone()));
            Err(message)
        }
    }
}
