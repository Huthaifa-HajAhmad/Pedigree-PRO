// Pedigree PRO — Native .ppro Import
//
// Imports pedigree data from Pedigree PRO's own .ppro export format.
// This is the primary import path for colleague-to-colleague sharing
// and data portability between Pedigree PRO instances.
//
// The .ppro format includes cryptographic provenance (Ed25519 signatures,
// SHA-256 content hashes) which are verified on import.
//
// Per ADR-004 §4.3: .ppro is a documented JSON format with:
//   - Pedigree data (title, canvas_data, notes)
//   - Version history
//   - Clinical annotations (node_annotations, phenotypes)
//   - Cryptographic provenance (creator_key, creator_signature, export_signature)
//
// Format and signature checks live in import_native/checks.rs; the rows written for
// each pedigree live in import_native/rows.rs.

mod checks;
mod rows;
#[cfg(test)]
mod tests;

use crate::import_common;
use crate::ppro_format::PproPedigreeData;
use crate::signatures;
use rusqlite::{params, Connection, OptionalExtension};
use std::sync::Mutex;

/// The result of an import: the pedigree it produced or matched, and whether that
/// pedigree was already in the library.
#[derive(Debug)]
pub struct ImportOutcome {
    pub pedigree_id: i64,
    pub duplicate: bool,
}

/// Imports a pedigree from .ppro JSON format into the local database.
///
/// Steps:
/// 1. Parse and validate the .ppro JSON
/// 2. Verify the creator and export signatures (if present) against the claimed keys
/// 3. If a pedigree with the same canvas is already here, return it and stop
/// 4. Insert the pedigree row
/// 5. Insert version history entries, clinical annotations and phenotypes
/// 6. Log the import activity
pub fn import_pedigree_ppro(
    db: &Mutex<Connection>,
    ppro_json: &str,
    importer_key: Option<&str>,
) -> Result<ImportOutcome, String> {
    let mut export = checks::parse_export(ppro_json)?;
    let pedigree = export.pedigree.take().ok_or("No pedigree data in export file")?;

    let (canvas_data_str, computed_hash) = canvas_text_and_hash(&pedigree);
    let creator_signature =
        checks::creator_signature_to_store(&pedigree, &export.provenance, computed_hash.as_deref())?;
    checks::verify_export_signature(&export.provenance, computed_hash.as_deref())?;

    let mut conn = db.lock().map_err(|e| e.to_string())?;
    // Every row of this import is written in one transaction. If any insert fails
    // the transaction is dropped unfinished and nothing is kept.
    let tx = conn
        .transaction()
        .map_err(|e| format!("Failed to start import: {}", e))?;

    if let Some(pedigree_id) = find_existing_pedigree(&tx, &pedigree)? {
        return Ok(ImportOutcome { pedigree_id, duplicate: true });
    }

    let pedigree_id = import_common::insert_pedigree(
        &tx,
        &pedigree.title,
        canvas_data_str.as_deref(),
        computed_hash.as_deref(),
        pedigree.notes.as_deref(),
        Some(export.provenance.creator_key.as_str()),
        creator_signature.as_deref(),
    )?;
    rows::insert_children(&tx, pedigree_id, &pedigree)?;
    import_common::log_activity(
        &tx,
        "imported",
        &format!("{} (from .ppro)", pedigree.title),
        importer_key,
    )?;

    tx.commit()
        .map_err(|e| format!("Failed to save import: {}", e))?;

    Ok(ImportOutcome { pedigree_id, duplicate: false })
}

/// The canvas as the text that gets stored, and its SHA-256 hash. Every hash is derived from
/// this one serialisation, which is also the text stored, so `pedigrees.canvas_hash` always
/// describes the bytes on disk.
fn canvas_text_and_hash(pedigree: &PproPedigreeData) -> (Option<String>, Option<String>) {
    let canvas_text = pedigree
        .canvas_data
        .as_ref()
        .map(|v| serde_json::to_string(v).unwrap_or_default());
    let hash = canvas_text
        .as_deref()
        .map(|d| signatures::hash_sha256(d.as_bytes()));
    (canvas_text, hash)
}

/// The id of a pedigree already stored with this canvas, if there is one. The same canvas
/// is never imported twice. The check accepts both hash forms, as the browser build does.
fn find_existing_pedigree(conn: &Connection, pedigree: &PproPedigreeData) -> Result<Option<i64>, String> {
    let Some(canvas) = &pedigree.canvas_data else {
        return Ok(None);
    };
    let hashes = checks::canvas_hash_candidates(canvas);
    conn.query_row(
        "SELECT id FROM pedigrees WHERE canvas_hash IN (?1, ?2) LIMIT 1",
        params![hashes[0], hashes[1]],
        |row| row.get::<_, i64>(0),
    )
    .optional()
    .map_err(|e| format!("Failed to check for an existing pedigree: {}", e))
}
