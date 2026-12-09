// Patient commands: list, look up, create, update and delete patients.
use super::types::{Patient, PatientInput, PatientUpdateInput};
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub fn list_patients(
    state: State<AppState>,
    search: Option<String>,
) -> Result<Vec<Patient>, String> {
    let db = state.lock_db()?;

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

    let mut stmt = db.prepare(query).map_err(|e| format!("Query error: {}", e))?;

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
    let db = state.lock_db()?;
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
pub fn create_patient(
    state: State<AppState>,
    input: PatientInput,
) -> Result<Patient, String> {
    let db = state.lock_db()?;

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
    input: PatientUpdateInput,
) -> Result<Patient, String> {
    let db = state.lock_db()?;
    let existing = db
        .query_row(
            "SELECT id, first_name, last_name, date_of_birth, sex, ethnicity, referral_reason, clinician_key, created_at, updated_at FROM patients WHERE id = ?1",
            params![id],
            map_patient,
        )
        .map_err(|e| format!("Patient not found: {}", e))?;
    db.execute(
        "UPDATE patients SET first_name = ?1, last_name = ?2, date_of_birth = ?3,
         sex = ?4, ethnicity = ?5, referral_reason = ?6, clinician_key = ?7,
         updated_at = datetime('now')
         WHERE id = ?8",
        params![
            input.first_name.unwrap_or(existing.first_name),
            input.last_name.unwrap_or(existing.last_name),
            input.date_of_birth.unwrap_or(existing.date_of_birth),
            input.sex.unwrap_or(existing.sex),
            input.ethnicity.unwrap_or(existing.ethnicity),
            input.referral_reason.unwrap_or(existing.referral_reason),
            input.clinician_key.unwrap_or(existing.clinician_key),
            id,
        ],
    )
    .map_err(|e| format!("Failed to update patient: {}", e))?;

    drop(db);
    get_patient(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_patient(state: State<AppState>, id: i64) -> Result<(), String> {
    let mut db = state.lock_db()?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    // CASCADE UNLINK
    let _ = tx.execute("UPDATE pedigrees SET patient_id = NULL WHERE patient_id = ?1", params![id]);

    let affected = tx
        .execute("DELETE FROM patients WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete patient: {}", e))?;

    if affected == 0 {
        return Err("Patient not found".to_string());
    }

    tx.commit().map_err(|e| format!("Failed to commit transaction: {}", e))?;
    Ok(())
}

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
