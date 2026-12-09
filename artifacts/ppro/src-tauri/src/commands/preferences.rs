// Preference commands: read and save the theme for this device.
use super::types::Preferences;
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub fn get_preferences(state: State<AppState>) -> Result<Preferences, String> {
    let db = state.lock_db()?;

    let device_id = crate::db::device::read_device_id_from_db(&db)
        .unwrap_or_else(|| "unknown-device".to_string());

    db.query_row(
        "SELECT device_id, theme, updated_at FROM app_preferences WHERE device_id = ?1",
        params![device_id],
        |row| {
            Ok(Preferences {
                device_id: row.get(0)?,
                theme: row.get(1)?,
                updated_at: row.get(2)?,
            })
        },
    )
    .or_else(|_| {
        let _ = db.execute(
             "INSERT OR IGNORE INTO app_preferences (device_id, theme, updated_at)
              VALUES (?1, 'clinical', datetime('now'))",
             params![device_id],
         );
         Ok(Preferences {
             device_id: device_id.to_string(),
             theme: "clinical".to_string(),
            updated_at: chrono::Utc::now().to_rfc3339(),
        })
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_preferences(state: State<AppState>, theme: String) -> Result<Preferences, String> {
    let db = state.lock_db()?;
    let device_id = crate::db::device::read_device_id_from_db(&db)
        .unwrap_or_else(|| "unknown-device".to_string());

    db.execute(
        "INSERT INTO app_preferences (device_id, theme, updated_at)
         VALUES (?1, ?2, datetime('now'))
         ON CONFLICT(device_id) DO UPDATE SET theme = ?2, updated_at = datetime('now')",
        params![device_id, theme],
    )
    .map_err(|e| format!("Failed to save preferences: {}", e))?;

    drop(db);
    get_preferences(state)
}
