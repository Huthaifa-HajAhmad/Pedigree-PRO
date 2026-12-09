// Profile commands: create, list, switch, update and delete local profiles and their keys.
use super::types::{Profile, ProfileInput};
use crate::profile_key_store::{self, PROFILE_KEY_SERVICE};
use crate::signatures;
use crate::AppState;
use rusqlite::params;
use tauri::State;

/// The OS keychain entry that holds one profile's private key.
pub(super) fn get_profile_keyring_entry(profile_id: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(PROFILE_KEY_SERVICE, &format!("profile_{}", profile_id))
        .map_err(|e| format!("Failed to access OS keychain for profile {}: {}", profile_id, e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_profile_key(profile_id: String) -> Result<(), String> {
    if let Ok(entry) = get_profile_keyring_entry(&profile_id) {
        let _ = entry.delete_password();
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn create_profile(
    state: State<AppState>,
    input: ProfileInput,
) -> Result<Profile, String> {
    let mut db = state.lock_db()?;
    let id = uuid::Uuid::new_v4().to_string();
    let (public_key, private_key) = signatures::generate_keypair();

    // The profile row and its key are written in one transaction. The key goes to the
    // OS keychain when it can, and into the encrypted database when it cannot.
    let tx = db.transaction().map_err(|e| format!("Failed to start profile creation: {}", e))?;
    tx.execute(
        "INSERT INTO local_profiles (id, display_name, role_label, public_key, created_at, last_used_at)
         VALUES (?1, ?2, ?3, ?4, datetime('now'), datetime('now'))",
        params![id, input.display_name, input.role_label, public_key],
    )
    .map_err(|e| format!("Failed to create profile: {}", e))?;
    let keychain_write = profile_key_store::write_keychain_key(&id, &private_key);
    profile_key_store::keep_new_key(&tx, &id, &private_key, keychain_write)?;

    // Log activity
    let _ = tx.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES ('profile_created', ?1, ?2, datetime('now'))",
        params![format!("profile_{}", id), public_key],
    );
    tx.commit()
        .map_err(|e| format!("Failed to save profile: {}", e))?;

    Ok(Profile {
        id,
        display_name: input.display_name,
        role_label: input.role_label,
        public_key,
        created_at: chrono::Utc::now().to_rfc3339(),
        last_used_at: chrono::Utc::now().to_rfc3339(),
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn list_profiles(state: State<AppState>) -> Result<Vec<Profile>, String> {
    let db = state.lock_db()?;
    let mut stmt = db
        .prepare(
            "SELECT id, display_name, role_label, public_key, created_at, last_used_at
             FROM local_profiles ORDER BY last_used_at DESC",
        )
        .map_err(|e| format!("Failed to prepare query: {}", e))?;

    let profiles = stmt
        .query_map([], |row| {
            Ok(Profile {
                id: row.get(0)?,
                display_name: row.get(1)?,
                role_label: row.get(2)?,
                public_key: row.get(3)?,
                created_at: row.get(4)?,
                last_used_at: row.get(5)?,
            })
        })
        .map_err(|e| format!("Failed to query profiles: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(profiles)
}

#[tauri::command(rename_all = "snake_case")]
pub fn switch_profile(state: State<AppState>, profile_id: String) -> Result<Profile, String> {
    let db = state.lock_db()?;

    db.execute(
        "UPDATE local_profiles SET last_used_at = datetime('now') WHERE id = ?1",
        params![profile_id],
    )
    .map_err(|e| format!("Failed to update profile: {}", e))?;

    // Log activity
    let _ = db.execute(
        "INSERT INTO activity_log (action, subject, timestamp)
         VALUES ('profile_switched', ?1, datetime('now'))",
        params![profile_id],
    );

    let profile = db
        .query_row(
            "SELECT id, display_name, role_label, public_key, created_at, last_used_at
             FROM local_profiles WHERE id = ?1",
            params![profile_id],
            |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    display_name: row.get(1)?,
                    role_label: row.get(2)?,
                    public_key: row.get(3)?,
                    created_at: row.get(4)?,
                    last_used_at: row.get(5)?,
                })
            },
        )
        .map_err(|e| format!("Profile not found: {}", e))?;

    Ok(profile)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_profile(state: State<AppState>, profile_id: String) -> Result<(), String> {
    let db = state.lock_db()?;

    let exists: bool = db
        .query_row(
            "SELECT COUNT(*) > 0 FROM local_profiles WHERE id = ?1",
            params![profile_id],
            |row| row.get(0),
        )
        .unwrap_or(false);

    if !exists {
        return Err("Profile not found".to_string());
    }

    // Clean up OS Keychain entry and any copy kept in the database
    let _ = delete_profile_key(profile_id.clone());
    profile_key_store::delete_fallback_key(&db, &profile_id)?;

    db.execute(
        "DELETE FROM local_profiles WHERE id = ?1",
        params![profile_id],
    )
    .map_err(|e| format!("Failed to delete profile: {}", e))?;

    // Log activity
    let _ = db.execute(
        "INSERT INTO activity_log (action, subject, timestamp)
         VALUES ('profile_deleted', ?1, datetime('now'))",
        params![format!("profile_{}", profile_id)],
    );

    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_profile(
    state: State<AppState>,
    id: String,
    display_name: String,
    role_label: String,
) -> Result<Profile, String> {
    let db = state.lock_db()?;

    db.execute(
        "UPDATE local_profiles SET display_name = ?1, role_label = ?2, last_used_at = datetime('now') WHERE id = ?3",
        params![display_name, role_label, id],
    )
    .map_err(|e| format!("Failed to update profile: {}", e))?;

    // Log activity
    let _ = db.execute(
        "INSERT INTO activity_log (action, subject, timestamp)
         VALUES ('profile_updated', ?1, datetime('now'))",
        params![id],
    );

    let profile = db
        .query_row(
            "SELECT id, display_name, role_label, public_key, created_at, last_used_at
             FROM local_profiles WHERE id = ?1",
            params![id],
            |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    display_name: row.get(1)?,
                    role_label: row.get(2)?,
                    public_key: row.get(3)?,
                    created_at: row.get(4)?,
                    last_used_at: row.get(5)?,
                })
            },
        )
        .map_err(|e| format!("Profile not found: {}", e))?;

    Ok(profile)
}

#[tauri::command(rename_all = "snake_case")]
pub fn export_profile(
    _state: State<AppState>,
    _profile_id: String,
    _passphrase: String,
) -> Result<String, String> {
    Err("Profile export not yet implemented".to_string())
}

#[tauri::command(rename_all = "snake_case")]
pub fn import_profile(
    _state: State<AppState>,
    _encrypted_blob: String,
    _passphrase: String,
) -> Result<Profile, String> {
    Err("Profile import not yet implemented".to_string())
}
