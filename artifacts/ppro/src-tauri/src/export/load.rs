// Pedigree PRO — .ppro Export Queries
//
// Reads the parts of a pedigree that an export writes: the pedigree row itself, its
// saved versions, its clinical annotations and its phenotypes.

use crate::ppro_format::PproVersionEntry;
use rusqlite::{params, Connection};

/// A pedigree row as it is stored, before it is shaped into the export document.
pub(super) struct StoredPedigree {
    pub title: String,
    pub canvas_data: Option<String>,
    pub canvas_hash: Option<String>,
    pub notes: Option<String>,
    pub creator_key: Option<String>,
    pub creator_signature: Option<String>,
}

pub(super) fn load_pedigree(conn: &Connection, pedigree_id: i64) -> Result<StoredPedigree, String> {
    conn.query_row(
        "SELECT title, canvas_data, canvas_hash, notes, creator_key, creator_signature
         FROM pedigrees WHERE id = ?1",
        params![pedigree_id],
        |row| {
            Ok(StoredPedigree {
                title: row.get(0)?,
                canvas_data: row.get(1)?,
                canvas_hash: row.get(2)?,
                notes: row.get(3)?,
                creator_key: row.get(4)?,
                creator_signature: row.get(5)?,
            })
        },
    )
    .map_err(|e| format!("Pedigree not found: {}", e))
}

pub(super) fn load_version_history(conn: &Connection, pedigree_id: i64) -> Result<Vec<PproVersionEntry>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT version_number, label, canvas_data, canvas_hash, saver_key, saver_signature, created_at
             FROM pedigree_versions
             WHERE pedigree_id = ?1
             ORDER BY version_number ASC",
        )
        .map_err(|e| format!("Failed to query versions: {}", e))?;

    let versions = stmt
        .query_map(params![pedigree_id], |row| {
            Ok(PproVersionEntry {
                version_number: row.get(0)?,
                label: row.get(1)?,
                canvas_data: row.get(2)?,
                canvas_hash: row.get(3)?,
                saver_key: row.get(4)?,
                saver_signature: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| format!("Failed to read versions: {}", e))?
        .filter_map(|r| r.ok())
        .collect();
    Ok(versions)
}

pub(super) fn load_node_annotations(conn: &Connection, pedigree_id: i64) -> Result<Vec<serde_json::Value>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT node_id, hpo_terms, omim_ids, variant_hgvs, test_results, clinical_notes,
                    affected_status, carrier_status
             FROM pedigree_node_annotations
             WHERE pedigree_id = ?1",
        )
        .map_err(|e| format!("Failed to query annotations: {}", e))?;

    let annotations = stmt
        .query_map(params![pedigree_id], |row| {
            let node_id: String = row.get(0)?;
            let hpo_terms: Option<String> = row.get(1)?;
            let omim_ids: Option<String> = row.get(2)?;
            let variant_hgvs: Option<String> = row.get(3)?;
            let test_results: Option<String> = row.get(4)?;
            let clinical_notes: Option<String> = row.get(5)?;
            let affected_status: String = row.get(6)?;
            let carrier_status: String = row.get(7)?;

            Ok(serde_json::json!({
                "node_id": node_id,
                "hpo_terms": hpo_terms,
                "omim_ids": omim_ids,
                "variant_hgvs": variant_hgvs,
                "test_results": test_results,
                "clinical_notes": clinical_notes,
                "affected_status": affected_status,
                "carrier_status": carrier_status,
            }))
        })
        .map_err(|e| format!("Failed to read annotations: {}", e))?
        .filter_map(|r| r.ok())
        .collect();
    Ok(annotations)
}

pub(super) fn load_phenotypes(conn: &Connection, pedigree_id: i64) -> Result<Vec<serde_json::Value>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT condition_name, omim_id, hpo_terms, inheritance_mode, notes
             FROM pedigree_phenotypes
             WHERE pedigree_id = ?1",
        )
        .map_err(|e| format!("Failed to query phenotypes: {}", e))?;

    let phenotypes = stmt
        .query_map(params![pedigree_id], |row| {
            let condition_name: String = row.get(0)?;
            let omim_id: Option<String> = row.get(1)?;
            let hpo_terms: Option<String> = row.get(2)?;
            let inheritance_mode: Option<String> = row.get(3)?;
            let notes: Option<String> = row.get(4)?;

            Ok(serde_json::json!({
                "condition_name": condition_name,
                "omim_id": omim_id,
                "hpo_terms": hpo_terms,
                "inheritance_mode": inheritance_mode,
                "notes": notes,
            }))
        })
        .map_err(|e| format!("Failed to read phenotypes: {}", e))?
        .filter_map(|r| r.ok())
        .collect();
    Ok(phenotypes)
}
