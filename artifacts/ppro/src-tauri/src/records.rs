// Pedigree PRO — Stored Pedigree Records
//
// The pedigree and saved-version shapes that both the database code and the command
// code use, and the rules that turn a stored pedigree row into a value and keep its
// creator signature valid. Lower layers use this module so they never depend on the
// command layer.

use crate::signatures;
use serde::{Deserialize, Serialize};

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
pub struct SafetySnapshot {
    pub id: String,
    pub created_at: String,
}

pub(crate) fn map_pedigree(row: &rusqlite::Row) -> rusqlite::Result<Pedigree> {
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

/// Picks the creator signature to store after an update. The stored signature signs the
/// old canvas hash, so it is kept only while the canvas is unchanged. A changed canvas
/// keeps a supplied signature only if it verifies against the new hash and the
/// pedigree's creator key. Otherwise it is cleared, so a stale signature is never stored.
pub(crate) fn creator_signature_after_update(
    existing: &Pedigree,
    new_hash: Option<&str>,
    supplied: Option<String>,
) -> Option<String> {
    if new_hash == existing.canvas_hash.as_deref() {
        return existing.creator_signature.clone();
    }
    let hash = new_hash?;
    let signature = supplied?;
    let creator_key = existing.creator_key.as_deref()?;
    match signatures::verify(hash.as_bytes(), &signature, creator_key) {
        Ok(true) => Some(signature),
        _ => None,
    }
}
