// Pedigree PRO — Tauri Command Handlers
//
// Each command mirrors the existing Express API route logic from
// artifacts/api-server/src/routes/, adapted for local SQLite access.
// All mutations include cryptographic signatures per ADR-001.
//
// Critical fixes applied (Phase 0-C hardening):
//   - PedigreeInput/VersionInput: accept creator_signature / saver_signature
//   - create_pedigree / save_version: store signatures in INSERT
//   - get_preferences / save_preferences: use persistent device UUID from db.rs
//   - list_pedigrees: compute node_count dynamically from canvas_data JSON
//   - Profile CRUD: full activity_log entries

use crate::db;
use crate::signatures;
use crate::AppState;
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::{Manager, State};

// =============================================================================
// Type Definitions
// =============================================================================

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Profile {
    pub id: String,
    pub display_name: String,
    pub role_label: String,
    pub public_key: String,
    pub created_at: String,
    pub last_used_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfileInput {
    pub display_name: String,
    pub role_label: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Patient {
    pub id: i64,
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub sex: Option<String>,
    pub ethnicity: Option<String>,
    pub referral_reason: Option<String>,
    pub clinician_key: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// Distinguishes an omitted JSON key (`None`) from an explicit JSON `null` (`Some(None)`)
/// so partial-update DTOs preserve omitted nullable columns while still allowing explicit clears.
fn deserialize_double_option<'de, T, D>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    T: Deserialize<'de>,
    D: serde::Deserializer<'de>,
{
    Deserialize::deserialize(deserializer).map(Some)
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PatientInput {
    pub first_name: String,
    pub last_name: String,
    pub date_of_birth: Option<String>,
    pub sex: Option<String>,
    pub ethnicity: Option<String>,
    pub referral_reason: Option<String>,
    pub clinician_key: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct UpdatePatientInput {
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub date_of_birth: Option<Option<String>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub sex: Option<Option<String>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub ethnicity: Option<Option<String>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub referral_reason: Option<Option<String>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub clinician_key: Option<Option<String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PedigreeSummary {
    pub id: i64,
    pub title: String,
    pub patient_id: Option<i64>,
    pub node_count: i64,
    pub version_count: i64,
    pub creator_key: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// Internal row from SQL query (includes canvas_data for post-processing).
struct SummaryRow {
    id: i64,
    title: String,
    patient_id: Option<i64>,
    node_count: i64,
    version_count: i64,
    creator_key: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Pedigree {
    pub id: i64,
    pub title: String,
    pub patient_id: Option<i64>,
    pub canvas_data: Option<String>,
    pub canvas_hash: Option<String>,
    pub notes: Option<String>,
    pub creator_key: Option<String>,
    pub creator_signature: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PedigreeInput {
    pub title: String,
    pub patient_id: Option<i64>,
    pub canvas_data: Option<String>,
    pub notes: Option<String>,
    pub creator_key: String,
    /// Ed25519 signature over (canvas_hash || created_at), computed by the frontend
    /// using the creator's private key from the OS keychain.
    pub creator_signature: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct UpdatePedigreeInput {
    pub title: Option<String>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub patient_id: Option<Option<i64>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub canvas_data: Option<Option<String>>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub notes: Option<Option<String>>,
    pub creator_key: Option<String>,
    #[serde(default, deserialize_with = "deserialize_double_option")]
    pub creator_signature: Option<Option<String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PedigreeVersion {
    pub id: i64,
    pub pedigree_id: i64,
    pub version_number: i64,
    pub label: Option<String>,
    pub canvas_data: String,
    pub canvas_hash: Option<String>,
    pub thumbnail: Option<String>,
    pub saver_key: Option<String>,
    pub saver_signature: Option<String>,
    pub nodes_count: Option<i64>,
    pub couple_count: Option<i64>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct VersionInput {
    pub label: Option<String>,
    pub canvas_data: String,
    pub thumbnail: Option<String>,
    pub saver_key: String,
    /// Ed25519 signature over (canvas_hash || created_at), computed by the frontend
    /// using the saver's private key from the OS keychain.
    pub saver_signature: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DashboardStats {
    pub total_patients: i64,
    pub total_pedigrees: i64,
    pub total_profiles: i64,
    pub pedigrees_this_week: i64,
    pub pedigrees_this_month: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ActivityItem {
    pub id: i64,
    pub action: String,
    pub subject: String,
    pub actor_key: Option<String>,
    pub timestamp: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Preferences {
    pub device_id: String,
    pub theme: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ShareResult {
    pub share_token: String,
    pub share_url: String,
    pub revoke_token: Option<String>,
    pub expires_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RelayPayload {
    pub ciphertext: String,
    pub encrypted_key: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SafetySnapshot {
    pub id: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfileKeyEntry {
    pub profile_id: String,
    pub private_key: String,
}

const PROFILE_KEY_SERVICE: &str = "org.pedigreepro.app.profiles";

fn get_profile_keyring_entry(profile_id: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(PROFILE_KEY_SERVICE, &format!("profile_{}", profile_id)).map_err(|e| {
        format!(
            "Failed to access OS keychain for profile {}: {}",
            profile_id, e
        )
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn store_profile_key(profile_id: String, private_key: String) -> Result<(), String> {
    let entry = get_profile_keyring_entry(&profile_id)?;
    entry
        .set_password(&private_key)
        .map_err(|e| format!("Failed to store profile private key in OS keychain: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_profile_key(profile_id: String) -> Result<String, String> {
    let entry = get_profile_keyring_entry(&profile_id)?;
    entry.get_password().map_err(|e| {
        format!(
            "Failed to retrieve profile private key from OS keychain: {}",
            e
        )
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_profile_key(profile_id: String) -> Result<(), String> {
    if let Ok(entry) = get_profile_keyring_entry(&profile_id) {
        let _ = entry.delete_password();
    }
    Ok(())
}

#[tauri::command(rename_all = "snake_case")]
pub fn list_profile_keys(state: State<AppState>) -> Result<Vec<ProfileKeyEntry>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare("SELECT id FROM local_profiles ORDER BY last_used_at DESC")
        .map_err(|e| e.to_string())?;
    let profile_ids: Vec<String> = stmt
        .query_map([], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();

    let mut entries = Vec::new();
    for id in profile_ids {
        if let Ok(entry) = get_profile_keyring_entry(&id) {
            if let Ok(key) = entry.get_password() {
                entries.push(ProfileKeyEntry {
                    profile_id: id,
                    private_key: key,
                });
            }
        }
    }
    Ok(entries)
}

#[tauri::command(rename_all = "snake_case")]
pub fn create_profile(state: State<AppState>, input: ProfileInput) -> Result<Profile, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let id = uuid::Uuid::new_v4().to_string();
    let (public_key, private_key) = signatures::generate_keypair();

    // Store private key directly in OS Keychain on desktop
    if let Ok(entry) = get_profile_keyring_entry(&id) {
        let _ = entry.set_password(&private_key);
    }

    db.execute(
        "INSERT INTO local_profiles (id, display_name, role_label, public_key, created_at, last_used_at)
         VALUES (?1, ?2, ?3, ?4, datetime('now'), datetime('now'))",
        params![id, input.display_name, input.role_label, public_key],
    )
    .map_err(|e| format!("Failed to create profile: {}", e))?;

    // Log activity
    let _ = db.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES ('profile_created', ?1, ?2, datetime('now'))",
        params![format!("profile_{}", id), public_key],
    );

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
    let db = state.db.lock().map_err(|e| e.to_string())?;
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
    let db = state.db.lock().map_err(|e| e.to_string())?;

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
    let db = state.db.lock().map_err(|e| e.to_string())?;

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

    // Clean up OS Keychain entry
    let _ = delete_profile_key(profile_id.clone());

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
    let db = state.db.lock().map_err(|e| e.to_string())?;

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

// =============================================================================
// Patient Commands
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub fn list_patients(
    state: State<AppState>,
    search: Option<String>,
) -> Result<Vec<Patient>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let query = if search.is_some() {
        "SELECT id, first_name, last_name, date_of_birth, sex, ethnicity, referral_reason,
                clinician_key, created_at, updated_at
         FROM patients
         WHERE first_name LIKE ?1 OR last_name LIKE ?1
         ORDER BY last_name, first_name"
    } else {
        "SELECT id, first_name, last_name, date_of_birth, sex, ethnicity, referral_reason,
                clinician_key, created_at, updated_at
         FROM patients ORDER BY last_name, first_name"
    };

    let mut stmt = db
        .prepare(query)
        .map_err(|e| format!("Query error: {}", e))?;

    let patients: Vec<Patient> = if let Some(ref s) = search {
        let pattern = format!("%{}%", s);
        stmt.query_map(params![pattern], map_patient)
            .map_err(|e| format!("Query error: {}", e))?
            .filter_map(|r| r.ok())
            .collect()
    } else {
        stmt.query_map([], map_patient)
            .map_err(|e| format!("Query error: {}", e))?
            .filter_map(|r| r.ok())
            .collect()
    };

    Ok(patients)
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_patient(state: State<AppState>, id: i64) -> Result<Patient, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.query_row(
        "SELECT id, first_name, last_name, date_of_birth, sex, ethnicity, referral_reason,
                clinician_key, created_at, updated_at
         FROM patients WHERE id = ?1",
        params![id],
        map_patient,
    )
    .map_err(|e| format!("Patient not found: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn create_patient(state: State<AppState>, input: PatientInput) -> Result<Patient, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    db.execute(
        "INSERT INTO patients (first_name, last_name, date_of_birth, sex, ethnicity,
         referral_reason, clinician_key, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, datetime('now'), datetime('now'))",
        params![
            input.first_name,
            input.last_name,
            input.date_of_birth,
            input.sex,
            input.ethnicity,
            input.referral_reason,
            input.clinician_key,
        ],
    )
    .map_err(|e| format!("Failed to create patient: {}", e))?;

    let id = db.last_insert_rowid();
    drop(db);
    get_patient(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_patient(
    state: State<AppState>,
    id: i64,
    input: UpdatePatientInput,
) -> Result<Patient, String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    let existing = tx
        .query_row(
            "SELECT id, first_name, last_name, date_of_birth, sex, ethnicity, referral_reason,
                    clinician_key, created_at, updated_at
             FROM patients WHERE id = ?1",
            params![id],
            map_patient,
        )
        .map_err(|e| format!("Patient not found: {}", e))?;

    let first_name = input.first_name.unwrap_or(existing.first_name);
    let last_name = input.last_name.unwrap_or(existing.last_name);
    let date_of_birth = input.date_of_birth.unwrap_or(existing.date_of_birth);
    let sex = input.sex.unwrap_or(existing.sex);
    let ethnicity = input.ethnicity.unwrap_or(existing.ethnicity);
    let referral_reason = input.referral_reason.unwrap_or(existing.referral_reason);
    let clinician_key = input.clinician_key.unwrap_or(existing.clinician_key);

    tx.execute(
        "UPDATE patients SET first_name = ?1, last_name = ?2, date_of_birth = ?3,
         sex = ?4, ethnicity = ?5, referral_reason = ?6, clinician_key = ?7,
         updated_at = datetime('now')
         WHERE id = ?8",
        params![
            first_name,
            last_name,
            date_of_birth,
            sex,
            ethnicity,
            referral_reason,
            clinician_key,
            id,
        ],
    )
    .map_err(|e| format!("Failed to update patient: {}", e))?;

    tx.commit()
        .map_err(|e| format!("Failed to commit transaction: {}", e))?;
    drop(db);
    get_patient(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_patient(state: State<AppState>, id: i64) -> Result<(), String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    // CASCADE UNLINK
    let _ = tx.execute(
        "UPDATE pedigrees SET patient_id = NULL WHERE patient_id = ?1",
        params![id],
    );

    let affected = tx
        .execute("DELETE FROM patients WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete patient: {}", e))?;

    if affected == 0 {
        return Err("Patient not found".to_string());
    }

    tx.commit()
        .map_err(|e| format!("Failed to commit transaction: {}", e))?;
    Ok(())
}

// =============================================================================
// Pedigree Commands
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub fn list_pedigrees(
    state: State<AppState>,
    patient_id: Option<i64>,
    search: Option<String>,
) -> Result<Vec<PedigreeSummary>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let mut sql = String::from(
        "SELECT p.id, p.title, p.patient_id,
                CAST(COALESCE((
                    SELECT pv.nodes_count FROM pedigree_versions pv
                    WHERE pv.pedigree_id = p.id
                    ORDER BY pv.version_number DESC LIMIT 1
                ), CASE WHEN p.canvas_data IS NULL THEN 0 ELSE COALESCE(json_array_length(json_extract(p.canvas_data, '$.nodes')), 0) END) AS INTEGER) AS node_count,
                CAST(COUNT(DISTINCT pv.id) AS INTEGER) AS version_count,
                p.creator_key, p.created_at, p.updated_at
         FROM pedigrees p
         LEFT JOIN pedigree_versions pv ON pv.pedigree_id = p.id
         WHERE 1=1",
    );

    if patient_id.is_some() {
        sql.push_str(" AND p.patient_id = ?1");
    }
    if search.is_some() {
        sql.push_str(" AND p.title LIKE ?2");
    }
    sql.push_str(" GROUP BY p.id ORDER BY p.updated_at DESC");

    let mut stmt = db
        .prepare(&sql)
        .map_err(|e| format!("Query error: {}", e))?;

    let rows: Vec<SummaryRow> = if let Some(pid) = patient_id {
        let pattern = search.map(|s| format!("%{}%", s)).unwrap_or_default();
        stmt.query_map(params![pid, pattern], map_summary_row)
            .map_err(|e| format!("Query error: {}", e))?
            .filter_map(|r| r.ok())
            .collect()
    } else if search.is_some() {
        let pattern = search.map(|s| format!("%{}%", s)).unwrap_or_default();
        stmt.query_map(params![pattern], map_summary_row)
            .map_err(|e| format!("Query error: {}", e))?
            .filter_map(|r| r.ok())
            .collect()
    } else {
        stmt.query_map([], map_summary_row)
            .map_err(|e| format!("Query error: {}", e))?
            .filter_map(|r| r.ok())
            .collect()
    };

    let summaries: Vec<PedigreeSummary> = rows
        .into_iter()
        .map(|r| PedigreeSummary {
            id: r.id,
            title: r.title,
            patient_id: r.patient_id,
            node_count: r.node_count,
            version_count: r.version_count,
            creator_key: r.creator_key,
            created_at: r.created_at,
            updated_at: r.updated_at,
        })
        .collect();

    Ok(summaries)
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_pedigree(state: State<AppState>, id: i64) -> Result<Pedigree, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.query_row(
        "SELECT id, title, patient_id, canvas_data, canvas_hash, notes,
                creator_key, creator_signature, created_at, updated_at
         FROM pedigrees WHERE id = ?1",
        params![id],
        map_pedigree,
    )
    .map_err(|e| format!("Pedigree not found: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn create_pedigree(state: State<AppState>, input: PedigreeInput) -> Result<Pedigree, String> {
    if input.canvas_data.as_ref().map_or(0, |d| d.len()) > 15 * 1024 * 1024 {
        return Err("Canvas data exceeds maximum permitted payload size of 15MB".to_string());
    }
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    let canvas_hash = input
        .canvas_data
        .as_ref()
        .map(|d| signatures::hash_sha256(d.as_bytes()));

    tx.execute(
        "INSERT INTO pedigrees (title, patient_id, canvas_data, canvas_hash, notes,
         creator_key, creator_signature, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, datetime('now'), datetime('now'))",
        params![
            input.title,
            input.patient_id,
            input.canvas_data,
            canvas_hash,
            input.notes,
            input.creator_key,
            input.creator_signature,
        ],
    )
    .map_err(|e| format!("Failed to create pedigree: {}", e))?;

    let id = tx.last_insert_rowid();

    let pedigree_subj = format!("pedigree_{}", id);
    let _ = tx.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES ('created', ?1, ?2, datetime('now'))",
        params![pedigree_subj, input.creator_key],
    );

    tx.commit()
        .map_err(|e| format!("Failed to commit transaction: {}", e))?;
    drop(db);
    get_pedigree(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_pedigree(
    state: State<AppState>,
    id: i64,
    input: UpdatePedigreeInput,
) -> Result<Pedigree, String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    let existing = tx
        .query_row(
            "SELECT id, title, patient_id, canvas_data, canvas_hash, notes,
                    creator_key, creator_signature, created_at, updated_at
             FROM pedigrees WHERE id = ?1",
            params![id],
            map_pedigree,
        )
        .map_err(|e| format!("Pedigree not found: {}", e))?;

    let title = input.title.unwrap_or(existing.title);
    let patient_id = input.patient_id.unwrap_or(existing.patient_id);
    let canvas_changed = match &input.canvas_data {
        Some(next_canvas) => next_canvas != &existing.canvas_data,
        None => false,
    };
    let canvas_data = input.canvas_data.unwrap_or(existing.canvas_data);
    if canvas_data.as_ref().map_or(0, |d| d.len()) > 15 * 1024 * 1024 {
        return Err("Canvas data exceeds maximum permitted payload size of 15MB".to_string());
    }
    let notes = input.notes.unwrap_or(existing.notes);
    let creator_key = input.creator_key.or(existing.creator_key);
    let creator_signature = match input.creator_signature {
        Some(sig) => sig,
        None if canvas_changed => None,
        None => existing.creator_signature,
    };
    let canvas_hash = canvas_data
        .as_ref()
        .map(|d| signatures::hash_sha256(d.as_bytes()));

    tx.execute(
        "UPDATE pedigrees SET title = ?1, patient_id = ?2, canvas_data = ?3, canvas_hash = ?4,
         notes = ?5, creator_key = ?6, creator_signature = ?7, updated_at = datetime('now')
         WHERE id = ?8",
        params![
            title,
            patient_id,
            canvas_data,
            canvas_hash,
            notes,
            creator_key,
            creator_signature,
            id,
        ],
    )
    .map_err(|e| format!("Failed to update pedigree: {}", e))?;

    let pedigree_subj = format!("pedigree_{}", id);
    let _ = tx.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES ('updated', ?1, ?2, datetime('now'))",
        params![pedigree_subj, creator_key],
    );

    tx.commit()
        .map_err(|e| format!("Failed to commit transaction: {}", e))?;
    drop(db);
    get_pedigree(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_pedigree(state: State<AppState>, id: i64) -> Result<(), String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    // CASCADE DELETES
    let _ = tx.execute(
        "DELETE FROM pedigree_versions WHERE pedigree_id = ?1",
        params![id],
    );
    let _ = tx.execute(
        "DELETE FROM pedigree_node_annotations WHERE pedigree_id = ?1",
        params![id],
    );
    let _ = tx.execute(
        "DELETE FROM pedigree_phenotypes WHERE pedigree_id = ?1",
        params![id],
    );

    let affected = tx
        .execute("DELETE FROM pedigrees WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete pedigree: {}", e))?;

    if affected == 0 {
        return Err("Pedigree not found".to_string());
    }

    let pedigree_subj = format!("pedigree_{}", id);
    let _ = tx.execute(
        "INSERT INTO activity_log (action, subject, timestamp)
         VALUES ('deleted', ?1, datetime('now'))",
        params![pedigree_subj],
    );

    tx.commit()
        .map_err(|e| format!("Failed to commit transaction: {}", e))?;
    Ok(())
}

// =============================================================================
// Version Commands
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub fn list_versions(
    state: State<AppState>,
    pedigree_id: i64,
) -> Result<Vec<PedigreeVersion>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = db
        .prepare(
            "SELECT id, pedigree_id, version_number, label, canvas_data, canvas_hash,
                    thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at
             FROM pedigree_versions
             WHERE pedigree_id = ?1
             ORDER BY version_number DESC",
        )
        .map_err(|e| format!("Query error: {}", e))?;

    let versions = stmt
        .query_map(params![pedigree_id], |row| {
            Ok(PedigreeVersion {
                id: row.get(0)?,
                pedigree_id: row.get(1)?,
                version_number: row.get(2)?,
                label: row.get(3)?,
                canvas_data: row.get(4)?,
                canvas_hash: row.get(5)?,
                thumbnail: row.get(6)?,
                saver_key: row.get(7)?,
                saver_signature: row.get(8)?,
                nodes_count: row.get(9)?,
                couple_count: row.get(10)?,
                created_at: row.get(11)?,
            })
        })
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(versions)
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_version(
    state: State<AppState>,
    pedigree_id: i64,
    input: VersionInput,
) -> Result<PedigreeVersion, String> {
    if input.canvas_data.len() > 15 * 1024 * 1024 {
        return Err("Canvas data exceeds maximum permitted payload size of 15MB".to_string());
    }
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let last_version: Option<i64> = db
        .query_row(
            "SELECT MAX(version_number) FROM pedigree_versions WHERE pedigree_id = ?1",
            params![pedigree_id],
            |row| row.get(0),
        )
        .ok()
        .flatten();

    let next_version = last_version.unwrap_or(0) + 1;
    let canvas_hash = signatures::hash_sha256(input.canvas_data.as_bytes());

    let nodes_count = serde_json::from_str::<serde_json::Value>(&input.canvas_data)
        .ok()
        .and_then(|v| {
            v.get("nodes")
                .and_then(|n| n.as_array())
                .map(|a| a.len() as i64)
        })
        .unwrap_or(0);
    let couple_count = serde_json::from_str::<serde_json::Value>(&input.canvas_data)
        .ok()
        .and_then(|v| {
            v.get("edges").and_then(|e| e.as_array()).map(|a| {
                a.iter()
                    .filter(|edge| edge.get("type").and_then(|t| t.as_str()) == Some("couple"))
                    .count() as i64
            })
        })
        .unwrap_or(0);

    db.execute(
        "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data,
         canvas_hash, thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, datetime('now'))",
        params![
            pedigree_id,
            next_version,
            input.label,
            input.canvas_data,
            canvas_hash,
            input.thumbnail,
            input.saver_key,
            input.saver_signature,
            nodes_count,
            couple_count,
        ],
    )
    .map_err(|e| format!("Failed to save version: {}", e))?;

    let id = db.last_insert_rowid();

    db.query_row(
        "SELECT id, pedigree_id, version_number, label, canvas_data, canvas_hash,
                thumbnail, saver_key, saver_signature, nodes_count, couple_count, created_at
         FROM pedigree_versions WHERE id = ?1",
        params![id],
        |row| {
            Ok(PedigreeVersion {
                id: row.get(0)?,
                pedigree_id: row.get(1)?,
                version_number: row.get(2)?,
                label: row.get(3)?,
                canvas_data: row.get(4)?,
                canvas_hash: row.get(5)?,
                thumbnail: row.get(6)?,
                saver_key: row.get(7)?,
                saver_signature: row.get(8)?,
                nodes_count: row.get(9)?,
                couple_count: row.get(10)?,
                created_at: row.get(11)?,
            })
        },
    )
    .map_err(|e| format!("Failed to retrieve saved version: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn restore_version(
    state: State<AppState>,
    pedigree_id: i64,
    version_id: i64,
) -> Result<Pedigree, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let canvas_data: String = db
        .query_row(
            "SELECT canvas_data FROM pedigree_versions WHERE id = ?1 AND pedigree_id = ?2",
            params![version_id, pedigree_id],
            |row| row.get(0),
        )
        .map_err(|e| format!("Version not found: {}", e))?;

    let canvas_hash = signatures::hash_sha256(canvas_data.as_bytes());

    db.execute(
        "UPDATE pedigrees SET canvas_data = ?1, canvas_hash = ?2, updated_at = datetime('now')
         WHERE id = ?3",
        params![canvas_data, canvas_hash, pedigree_id],
    )
    .map_err(|e| format!("Failed to restore version: {}", e))?;

    drop(db);
    get_pedigree(state, pedigree_id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_version(
    state: State<AppState>,
    pedigree_id: i64,
    version_id: i64,
) -> Result<serde_json::Value, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let affected = db
        .execute(
            "DELETE FROM pedigree_versions WHERE id = ?1 AND pedigree_id = ?2",
            params![version_id, pedigree_id],
        )
        .map_err(|e| format!("Failed to delete version: {}", e))?;

    Ok(serde_json::json!({ "deleted": affected > 0 }))
}

// =============================================================================
// Dashboard Commands
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub fn get_dashboard_stats(state: State<AppState>) -> Result<DashboardStats, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let total_patients: i64 = db
        .query_row("SELECT COUNT(*) FROM patients", [], |row| row.get(0))
        .unwrap_or(0);

    let total_pedigrees: i64 = db
        .query_row("SELECT COUNT(*) FROM pedigrees", [], |row| row.get(0))
        .unwrap_or(0);

    let total_profiles: i64 = db
        .query_row("SELECT COUNT(*) FROM local_profiles", [], |row| row.get(0))
        .unwrap_or(0);

    let pedigrees_this_week: i64 = db
        .query_row(
            "SELECT COUNT(*) FROM pedigrees WHERE created_at >= datetime('now', '-7 days')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let pedigrees_this_month: i64 = db
        .query_row(
            "SELECT COUNT(*) FROM pedigrees WHERE created_at >= datetime('now', '-30 days')",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    Ok(DashboardStats {
        total_patients,
        total_pedigrees,
        total_profiles,
        pedigrees_this_week,
        pedigrees_this_month,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_recent_activity(
    state: State<AppState>,
    limit: Option<i64>,
) -> Result<Vec<ActivityItem>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let limit = limit.unwrap_or(20).clamp(1, 100);

    let mut stmt = db
        .prepare(
            "SELECT id, action, subject, actor_key, timestamp
             FROM activity_log ORDER BY timestamp DESC LIMIT ?1",
        )
        .map_err(|e| format!("Query error: {}", e))?;

    let activities = stmt
        .query_map(params![limit], |row| {
            Ok(ActivityItem {
                id: row.get(0)?,
                action: row.get(1)?,
                subject: row.get(2)?,
                actor_key: row.get(3)?,
                timestamp: row.get(4)?,
            })
        })
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(activities)
}

#[tauri::command(rename_all = "snake_case")]
pub fn clear_activity_log(state: State<AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("DELETE FROM activity_log", [])
        .map_err(|e| format!("Delete error: {}", e))?;
    Ok(())
}

// =============================================================================
// Preferences Commands
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub fn get_preferences(state: State<AppState>) -> Result<Preferences, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let device_id = db::read_device_id_from_db(&db).unwrap_or_else(|| "unknown-device".to_string());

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
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let device_id = db::read_device_id_from_db(&db).unwrap_or_else(|| "unknown-device".to_string());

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

// =============================================================================
// Sharing Commands (Stubs — implemented in relay.rs)
// =============================================================================

#[tauri::command(rename_all = "snake_case")]
pub async fn share_pedigree(
    state: State<'_, AppState>,
    pedigree_id: i64,
    _recipient_key: String,
) -> Result<String, String> {
    let ppro_json =
        crate::export::export_pedigree_ppro_inner(&state.db, pedigree_id, &_recipient_key)?;
    Ok(ppro_json)
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_share(
    ciphertext: String,
    encrypted_key: String,
    ttl_hours: Option<u32>,
) -> Result<ShareResult, String> {
    let (share_token, share_url, revoke_token, expires_at) =
        crate::relay::share_encrypted_payload(&ciphertext, &encrypted_key, ttl_hours).await?;
    Ok(ShareResult {
        share_token,
        share_url,
        revoke_token,
        expires_at: Some(expires_at),
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_receive(share_token: String) -> Result<RelayPayload, String> {
    let (ciphertext, encrypted_key) = crate::relay::fetch_shared_payload(&share_token).await?;
    Ok(RelayPayload {
        ciphertext,
        encrypted_key,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub async fn relay_revoke(share_token: String, revoke_token: Option<String>) -> Result<(), String> {
    crate::relay::revoke_shared_payload(&share_token, revoke_token.as_deref()).await
}

#[tauri::command(rename_all = "snake_case")]
pub async fn import_shared(
    share_token: String,
    _importer_key: Option<String>,
) -> Result<RelayPayload, String> {
    let (ciphertext, encrypted_key) = crate::relay::fetch_shared_payload(&share_token).await?;
    Ok(RelayPayload {
        ciphertext,
        encrypted_key,
    })
}

// =============================================================================
// Import Commands (Native .ppro + Legacy)
// =============================================================================

// =============================================================================
// Database Management Commands (Backup, Restore, Key Rotation)
// =============================================================================

/// Creates a timestamped backup of the encrypted database file.
/// Returns the filesystem path to the backup.
#[tauri::command(rename_all = "snake_case")]
pub fn backup_database(app: tauri::AppHandle, state: State<AppState>) -> Result<String, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    // Ensure all WAL changes are checkpointed to data.db before copying
    db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
        .map_err(|e| format!("Failed to checkpoint WAL before backup: {}", e))?;
    drop(db);
    crate::db::backup_database(&app)
}

/// Restores the database from a backup file.
/// Creates a safety backup of the current database before overwriting.
#[tauri::command(rename_all = "snake_case")]
pub fn restore_database(
    app: tauri::AppHandle,
    state: State<AppState>,
    backup_path: String,
) -> Result<(), String> {
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let _ = db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);");
    // Swap with an in-memory connection to release any OS file locks on data.db before file overwrite
    *db = rusqlite::Connection::open_in_memory().map_err(|e| e.to_string())?;

    if let Err(restore_err) = crate::db::restore_database(&app, &backup_path) {
        // The swap above left the app holding an empty in-memory database. Without
        // reopening the on-disk one the session would keep running against a blank
        // DB and the next auto-save could overwrite the user's real data.
        match crate::db::init_db(&app) {
            Ok(previous) => *db = previous,
            Err(reopen_err) => {
                return Err(format!(
                    "{} (additionally, the existing database could not be reopened: {} — restart the app)",
                    restore_err, reopen_err
                ));
            }
        }
        return Err(restore_err);
    }

    match crate::db::init_db(&app) {
        Ok(new_conn) => {
            *db = new_conn;
            Ok(())
        }
        Err(e) => Err(format!(
            "Restore completed but the database could not be reopened: {} — restart the app",
            e
        )),
    }
}

/// Retrieves list of available pre-restore safety snapshots.
#[tauri::command(rename_all = "snake_case")]
pub fn get_safety_snapshots(app: tauri::AppHandle) -> Result<Vec<SafetySnapshot>, String> {
    crate::db::list_safety_snapshots(&app)
}

/// Restores database from a specific pre-restore safety snapshot.
#[tauri::command(rename_all = "snake_case")]
pub fn restore_safety_snapshot(
    app: tauri::AppHandle,
    state: State<AppState>,
    snapshot_id: String,
) -> Result<(), String> {
    restore_database(app, state, snapshot_id)
}

/// Rotates the SQLCipher encryption key.
///
/// Generates a new master secret, re-encrypts the database with it,
/// and stores the new secret in the OS keychain.
/// This should be done periodically for security hygiene.
#[tauri::command(rename_all = "snake_case")]
pub fn rotate_key(app: tauri::AppHandle, state: State<AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    crate::db::rotate_encryption_key(&app, &db)
}

/// Permanently wipes all client-side database data, backups, and keychain secrets on desktop.
#[tauri::command(rename_all = "snake_case")]
pub fn wipe_all_data(app: tauri::AppHandle, state: State<AppState>) -> Result<(), String> {
    use tauri::Manager;
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {}", e))?;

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

    crate::db::wipe_all_database_data(&app_dir)?;

    // Re-initialize a fresh empty database
    let new_conn = crate::db::init_db(&app)?;
    *db = new_conn;

    Ok(())
}

// =============================================================================
// Import Commands (Native .ppro + Legacy)
// =============================================================================

/// Imports a pedigree from a native .ppro JSON file.
///
/// This is the standard import path for files produced by Pedigree PRO's
/// export feature, or received via encrypted sharing (colleague-to-colleague).
///
/// The .ppro content is read from the file at `path` and imported with full
/// cryptographic provenance verification.
#[tauri::command(rename_all = "snake_case")]
pub fn import_pedigree_native(
    app: tauri::AppHandle,
    state: State<AppState>,
    path: String,
    importer_key: String,
) -> Result<Pedigree, String> {
    validate_import_path(&app, &path)?;
    let ppro_json = std::fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read file '{}': {}", path, e))?;

    let new_id = crate::import_native::import_pedigree_ppro(&state.db, &ppro_json, &importer_key)?;

    get_pedigree(state, new_id)
}

/// Imports a pedigree from raw .ppro JSON content (not a file path).
/// Used by the frontend after client-side decryption of shared data.
#[tauri::command(rename_all = "snake_case")]
pub fn import_pedigree_from_json(
    state: State<AppState>,
    json_content: String,
    importer_key: String,
) -> Result<Pedigree, String> {
    if json_content.len() > 15 * 1024 * 1024 {
        return Err("Import content exceeds maximum permitted size of 15MB".to_string());
    }
    let new_id =
        crate::import_native::import_pedigree_ppro(&state.db, &json_content, &importer_key)?;
    get_pedigree(state, new_id)
}

/// Imports an entire legacy HaploPainter SQLite database.
///
/// Reads all tables (patients, pedigrees, pedigree_versions, activity_log, users)
/// from the legacy database file at `path` and migrates them into the Pedigree PRO
/// schema with dual-write (both legacy `*ById` columns and new `*_key` columns).
///
/// Returns a structured summary with counts of imported records and the
/// migration profile key.
#[tauri::command(rename_all = "snake_case")]
pub fn import_pedigree_legacy(
    app: tauri::AppHandle,
    state: State<AppState>,
    path: String,
) -> Result<crate::import_legacy::LegacyImportSummary, String> {
    validate_import_path(&app, &path)?;
    crate::import_legacy::import_legacy_database(&state.db, &path)
}
// =============================================================================
// Path Validation
// =============================================================================

pub(crate) fn validate_import_path(app: &tauri::AppHandle, path: &str) -> Result<(), String> {
    use std::path::PathBuf;
    let canonical = PathBuf::from(path)
        .canonicalize()
        .map_err(|e| format!("Invalid path '{}': {}", path, e))?;
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;

    let mut allowed_dirs = vec![app_data];
    if let Some(doc) = dirs::document_dir() {
        allowed_dirs.push(doc);
    }
    if let Some(dl) = dirs::download_dir() {
        allowed_dirs.push(dl);
    }
    if let Some(desk) = dirs::desktop_dir() {
        allowed_dirs.push(desk);
    }

    let is_allowed = allowed_dirs.iter().any(|dir| {
        if let Ok(dir_canonical) = dir.canonicalize() {
            canonical.starts_with(&dir_canonical)
        } else {
            false
        }
    });
    if !is_allowed {
        return Err(format!(
            "Access denied: path '{}' is outside allowed directories",
            path
        ));
    }
    Ok(())
}

// =============================================================================
// Row Mapping Helpers
// =============================================================================

fn map_patient(row: &rusqlite::Row) -> rusqlite::Result<Patient> {
    Ok(Patient {
        id: row.get(0)?,
        first_name: row.get(1)?,
        last_name: row.get(2)?,
        date_of_birth: row.get(3)?,
        sex: row.get(4)?,
        ethnicity: row.get(5)?,
        referral_reason: row.get(6)?,
        clinician_key: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

fn map_pedigree(row: &rusqlite::Row) -> rusqlite::Result<Pedigree> {
    Ok(Pedigree {
        id: row.get(0)?,
        title: row.get(1)?,
        patient_id: row.get(2)?,
        canvas_data: row.get(3)?,
        canvas_hash: row.get(4)?,
        notes: row.get(5)?,
        creator_key: row.get(6)?,
        creator_signature: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

fn map_summary_row(row: &rusqlite::Row) -> rusqlite::Result<SummaryRow> {
    Ok(SummaryRow {
        id: row.get(0)?,
        title: row.get(1)?,
        patient_id: row.get(2)?,
        node_count: row.get(3)?,
        version_count: row.get(4)?,
        creator_key: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

#[tauri::command(rename_all = "snake_case")]
pub fn disable_zoom(window: tauri::WebviewWindow) -> Result<(), String> {
    crate::configure_webview_zoom(&window);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn partial_update_dtos_distinguish_omitted_vs_explicit_null() {
        let rename_only: UpdatePedigreeInput =
            serde_json::from_str(r#"{"title": "Renamed Tree"}"#).expect("rename-only JSON parses");
        assert_eq!(rename_only.title.as_deref(), Some("Renamed Tree"));
        assert_eq!(rename_only.patient_id, None);
        assert_eq!(rename_only.canvas_data, None);
        assert_eq!(rename_only.notes, None);
        assert_eq!(rename_only.creator_key, None);
        assert_eq!(rename_only.creator_signature, None);

        let clear_patient: UpdatePedigreeInput =
            serde_json::from_str(r#"{"patient_id": null, "notes": "Updated note"}"#)
                .expect("explicit-null JSON parses");
        assert_eq!(clear_patient.patient_id, Some(None));
        assert_eq!(clear_patient.notes, Some(Some("Updated note".to_string())));

        let patient_partial: UpdatePatientInput =
            serde_json::from_str(r#"{"first_name": "Ada", "ethnicity": null}"#)
                .expect("partial patient JSON parses");
        assert_eq!(patient_partial.first_name.as_deref(), Some("Ada"));
        assert_eq!(patient_partial.last_name, None);
        assert_eq!(patient_partial.ethnicity, Some(None));
        assert_eq!(patient_partial.date_of_birth, None);
    }
}
