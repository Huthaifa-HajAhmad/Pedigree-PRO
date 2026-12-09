// Device id: a stable value for this installation. It salts the database key and keys the preferences row.
use rusqlite::Connection;
use sha2::{Digest, Sha256};
use std::path::Path;

pub(super) fn get_or_create_device_id(db_path: &Path) -> Result<String, String> {
    let mut hasher = Sha256::new();
    hasher.update(db_path.to_string_lossy().as_bytes());
    let hash = hasher.finalize();
    let id = hex::encode(&hash[..16]);
    Ok(format!("device-{}", &id[..12]))
}

pub fn read_device_id_from_db(conn: &Connection) -> Option<String> {
    conn.query_row(
        "SELECT device_id FROM app_preferences LIMIT 1",
        [],
        |row| row.get(0),
    )
    .ok()
}

pub(super) fn persist_device_id(conn: &Connection, device_id: &str) -> Result<(), String> {
    conn.execute(
        "INSERT INTO app_preferences (device_id, theme, updated_at)
         VALUES (?1, 'clinical', datetime('now'))
         ON CONFLICT(device_id) DO UPDATE
         SET device_id = ?1, updated_at = datetime('now')",
        rusqlite::params![device_id],
    )
    .map_err(|e| format!("Failed to persist device_id: {}", e))?;
    Ok(())
}
