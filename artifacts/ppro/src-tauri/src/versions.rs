// Pedigree PRO — Saved Pedigree Versions
//
// Database work for saved versions (snapshots of a pedigree's canvas): listing,
// fetching one, deleting and restoring. The Tauri command wrappers in commands/versions.rs
// call these functions. The browser build mirrors them in
// lib/browser-backend/src/commands/versionCommands.ts.

use crate::records::{creator_signature_after_update, map_pedigree, PedigreeVersion};
use crate::signatures;
use rusqlite::{params, Connection, Row};
use serde::Serialize;
use std::sync::OnceLock;

/// Edge types that join two people as partners. The browser build reads the same file.
const COUPLE_EDGE_TYPES_JSON: &str =
    include_str!("../../../../lib/browser-backend/src/couple-edge-types.json");

/// A saved version without its canvas. Lists return these so they stay small.
#[derive(Debug, Serialize)]
pub struct PedigreeVersionSummary {
    pub id: i64,
    pub pedigree_id: i64,
    pub version_number: i64,
    pub label: Option<String>,
    pub canvas_hash: Option<String>,
    pub thumbnail: Option<String>,
    pub saver_key: Option<String>,
    pub saver_signature: Option<String>,
    pub nodes_count: Option<i64>,
    pub couple_count: Option<i64>,
    pub created_at: String,
}

fn couple_edge_types() -> &'static [String] {
    static TYPES: OnceLock<Vec<String>> = OnceLock::new();
    TYPES.get_or_init(|| {
        serde_json::from_str(COUPLE_EDGE_TYPES_JSON)
            .expect("couple-edge-types.json must be a JSON array of strings")
    })
}

/// Counts the people (nodes) and partnership edges in a canvas.
/// A canvas that is not valid JSON counts as empty.
pub fn count_nodes_and_couples(canvas_data: &str) -> (i64, i64) {
    let Ok(canvas) = serde_json::from_str::<serde_json::Value>(canvas_data) else {
        return (0, 0);
    };
    let nodes = canvas
        .get("nodes")
        .and_then(|n| n.as_array())
        .map_or(0, |n| n.len() as i64);
    let couples = canvas
        .get("edges")
        .and_then(|e| e.as_array())
        .map_or(0, |edges| {
            edges
                .iter()
                .filter(|edge| {
                    edge.get("type")
                        .and_then(|t| t.as_str())
                        .is_some_and(|t| couple_edge_types().iter().any(|c| c == t))
                })
                .count() as i64
        });
    (nodes, couples)
}

pub fn list_versions(db: &Connection, pedigree_id: i64) -> Result<Vec<PedigreeVersionSummary>, String> {
    let mut stmt = db
        .prepare(
            "SELECT id, pedigree_id, version_number, label, canvas_hash, thumbnail,
                    saver_key, saver_signature, nodes_count, couple_count, created_at
             FROM pedigree_versions
             WHERE pedigree_id = ?1
             ORDER BY version_number DESC",
        )
        .map_err(|e| format!("Query error: {}", e))?;

    let versions = stmt
        .query_map(params![pedigree_id], |row| {
            Ok(PedigreeVersionSummary {
                id: row.get(0)?,
                pedigree_id: row.get(1)?,
                version_number: row.get(2)?,
                label: row.get(3)?,
                canvas_hash: row.get(4)?,
                thumbnail: row.get(5)?,
                saver_key: row.get(6)?,
                saver_signature: row.get(7)?,
                nodes_count: row.get(8)?,
                couple_count: row.get(9)?,
                created_at: row.get(10)?,
            })
        })
        .map_err(|e| format!("Query error: {}", e))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(versions)
}

fn map_version(row: &Row) -> rusqlite::Result<PedigreeVersion> {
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
}

pub fn get_version(db: &Connection, pedigree_id: i64, version_id: i64) -> Result<PedigreeVersion, String> {
    db.query_row(
        "SELECT id, pedigree_id, version_number, label, canvas_data, canvas_hash, thumbnail,
                saver_key, saver_signature, nodes_count, couple_count, created_at
         FROM pedigree_versions
         WHERE id = ?1 AND pedigree_id = ?2",
        params![version_id, pedigree_id],
        map_version,
    )
    .map_err(|e| format!("Version not found: {}", e))
}

/// Returns whether a row was removed, so the caller can tell "deleted" from "not found".
pub fn delete_version(db: &Connection, pedigree_id: i64, version_id: i64) -> Result<bool, String> {
    let affected = db
        .execute(
            "DELETE FROM pedigree_versions WHERE id = ?1 AND pedigree_id = ?2",
            params![version_id, pedigree_id],
        )
        .map_err(|e| format!("Failed to delete version: {}", e))?;
    Ok(affected > 0)
}

/// Puts a saved canvas back into the pedigree. The creator signature follows the
/// same rule as update_pedigree: the old one is kept when the canvas is unchanged.
/// A changed canvas keeps `supplied_signature` only if it verifies for the restored
/// canvas. Otherwise the signature is cleared.
pub fn restore_version(
    db: &Connection,
    pedigree_id: i64,
    version_id: i64,
    supplied_signature: Option<String>,
) -> Result<(), String> {
    let canvas_data = get_version(db, pedigree_id, version_id)?.canvas_data;
    let canvas_hash = signatures::hash_sha256(canvas_data.as_bytes());
    let existing = db
        .query_row(
            "SELECT id, title, patient_id, canvas_data, canvas_hash, notes, creator_key,
                    creator_signature, created_at, updated_at
             FROM pedigrees WHERE id = ?1",
            params![pedigree_id],
            map_pedigree,
        )
        .map_err(|e| format!("Pedigree not found: {}", e))?;
    let creator_signature =
        creator_signature_after_update(&existing, Some(&canvas_hash), supplied_signature);

    db.execute(
        "UPDATE pedigrees SET canvas_data = ?1, canvas_hash = ?2, creator_signature = ?3,
                updated_at = datetime('now')
         WHERE id = ?4",
        params![canvas_data, canvas_hash, creator_signature, pedigree_id],
    )
    .map_err(|e| format!("Failed to restore version: {}", e))?;
    Ok(())
}

/// Recomputes nodes_count and couple_count for every saved version. Migration 008
/// runs this once, so versions saved before the counts existed show real numbers.
pub fn backfill_version_counts(db: &Connection) -> Result<(), String> {
    let mut stmt = db
        .prepare("SELECT id, canvas_data FROM pedigree_versions")
        .map_err(|e| format!("Query error: {}", e))?;
    let rows = stmt
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?)))
        .map_err(|e| format!("Query error: {}", e))?
        .collect::<rusqlite::Result<Vec<_>>>()
        .map_err(|e| format!("Failed to read saved versions: {}", e))?;

    for (id, canvas_data) in rows {
        let (nodes, couples) = count_nodes_and_couples(&canvas_data);
        db.execute(
            "UPDATE pedigree_versions SET nodes_count = ?1, couple_count = ?2 WHERE id = ?3",
            params![nodes, couples, id],
        )
        .map_err(|e| format!("Failed to update version counts: {}", e))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests;
