// Pedigree commands: look up, create, update and delete pedigrees, and keep the creator signature valid.
use super::types::{PedigreeInput, PedigreeUpdateInput};
use crate::records::{creator_signature_after_update, map_pedigree, Pedigree};
use crate::signatures;
use crate::AppState;
use rusqlite::params;
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub fn get_pedigree(state: State<AppState>, id: i64) -> Result<Pedigree, String> {
    let db = state.lock_db()?;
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
pub fn create_pedigree(
    state: State<AppState>,
    input: PedigreeInput,
) -> Result<Pedigree, String> {
    if input.canvas_data.as_ref().map_or(0, |d| d.len()) > 15 * 1024 * 1024 {
        return Err("Canvas data exceeds maximum permitted payload size of 15MB".to_string());
    }
    let mut db = state.lock_db()?;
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

    tx.commit().map_err(|e| format!("Failed to commit transaction: {}", e))?;
    drop(db);
    get_pedigree(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn update_pedigree(
    state: State<AppState>,
    id: i64,
    input: PedigreeUpdateInput,
) -> Result<Pedigree, String> {
    if input.canvas_data.as_ref().and_then(Option::as_ref).map_or(0, String::len) > 15 * 1024 * 1024 {
        return Err("Canvas data exceeds maximum permitted payload size of 15MB".to_string());
    }
    let mut db = state.lock_db()?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    let existing = tx
        .query_row("SELECT id, title, patient_id, canvas_data, canvas_hash, notes, creator_key, creator_signature, created_at, updated_at FROM pedigrees WHERE id = ?1", params![id], map_pedigree)
        .map_err(|e| format!("Pedigree not found: {}", e))?;

    let canvas_data = input.canvas_data.unwrap_or_else(|| existing.canvas_data.clone());
    let canvas_hash = canvas_data.as_ref().map(|d| signatures::hash_sha256(d.as_bytes()));
    let creator_signature =
        creator_signature_after_update(&existing, canvas_hash.as_deref(), input.creator_signature.flatten());
    let title = input.title.unwrap_or_else(|| existing.title.clone());
    let patient_id = input.patient_id.unwrap_or(existing.patient_id);
    let notes = input.notes.unwrap_or_else(|| existing.notes.clone());

    tx.execute(
        "UPDATE pedigrees SET title = ?1, patient_id = ?2, canvas_data = ?3, canvas_hash = ?4, creator_signature = ?5, notes = ?6, updated_at = datetime('now') WHERE id = ?7",
        params![title, patient_id, canvas_data, canvas_hash, creator_signature, notes, id],
    )
    .map_err(|e| format!("Failed to update pedigree: {}", e))?;

    let pedigree_subj = format!("pedigree_{}", id);
    let actor = existing.creator_key.unwrap_or_default();
    let _ = tx.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES ('updated', ?1, ?2, datetime('now'))",
        params![pedigree_subj, actor],
    );

    tx.commit().map_err(|e| format!("Failed to commit transaction: {}", e))?;
    drop(db);
    get_pedigree(state, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_pedigree(state: State<AppState>, id: i64) -> Result<(), String> {
    let mut db = state.lock_db()?;
    let tx = db.transaction().map_err(|e| e.to_string())?;

    // CASCADE DELETES
    let _ = tx.execute("DELETE FROM pedigree_versions WHERE pedigree_id = ?1", params![id]);
    let _ = tx.execute("DELETE FROM pedigree_node_annotations WHERE pedigree_id = ?1", params![id]);
    let _ = tx.execute("DELETE FROM pedigree_phenotypes WHERE pedigree_id = ?1", params![id]);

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

    tx.commit().map_err(|e| format!("Failed to commit transaction: {}", e))?;
    Ok(())
}
