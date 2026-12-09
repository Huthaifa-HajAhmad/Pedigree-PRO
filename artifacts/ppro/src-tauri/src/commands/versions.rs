// Version commands: list, read, save, restore and delete the saved versions of a pedigree.
use super::pedigrees::get_pedigree;
use super::types::VersionInput;
use crate::records::{Pedigree, PedigreeVersion};
use crate::signatures;
use crate::versions::{self, PedigreeVersionSummary};
use crate::AppState;
use rusqlite::{params, Connection};
use tauri::State;

#[tauri::command(rename_all = "snake_case")]
pub fn list_versions(state: State<AppState>, pedigree_id: i64) -> Result<Vec<PedigreeVersionSummary>, String> {
    let db = state.lock_db()?;
    versions::list_versions(&db, pedigree_id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn get_version(
    state: State<AppState>,
    pedigree_id: i64,
    version_id: i64,
) -> Result<PedigreeVersion, String> {
    let db = state.lock_db()?;
    versions::get_version(&db, pedigree_id, version_id)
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
    let db = state.lock_db()?;

    let next_version = next_version_number(&db, pedigree_id);
    let canvas_hash = signatures::hash_sha256(input.canvas_data.as_bytes());

    let (nodes_count, couple_count) = versions::count_nodes_and_couples(&input.canvas_data);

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
    load_version(&db, id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn restore_version(
    state: State<AppState>,
    pedigree_id: i64,
    version_id: i64,
    creator_signature: Option<String>,
) -> Result<Pedigree, String> {
    let db = state.lock_db()?;
    versions::restore_version(&db, pedigree_id, version_id, creator_signature)?;
    drop(db);
    get_pedigree(state, pedigree_id)
}

#[tauri::command(rename_all = "snake_case")]
pub fn delete_version(
    state: State<AppState>,
    pedigree_id: i64,
    version_id: i64,
) -> Result<serde_json::Value, String> {
    let db = state.lock_db()?;
    let deleted = versions::delete_version(&db, pedigree_id, version_id)?;
    Ok(serde_json::json!({ "deleted": deleted }))
}

/// The number the next saved version gets: one more than the highest number so far.
fn next_version_number(db: &Connection, pedigree_id: i64) -> i64 {
    let last_version: Option<i64> = db
        .query_row(
            "SELECT MAX(version_number) FROM pedigree_versions WHERE pedigree_id = ?1",
            params![pedigree_id],
            |row| row.get(0),
        )
        .ok()
        .flatten();

    last_version.unwrap_or(0) + 1
}

/// Reads one saved version back, with its stored columns.
fn load_version(db: &Connection, id: i64) -> Result<PedigreeVersion, String> {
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
