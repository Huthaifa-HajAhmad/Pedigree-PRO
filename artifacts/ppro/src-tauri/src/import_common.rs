// Pedigree PRO — Shared Import Helpers
//
// Common database insertion functions used by the native .ppro import.
//
// Each helper performs a single INSERT and returns the new row ID. Helpers with many
// columns take a row struct, so each call site names every field it fills.

use rusqlite::{params, Connection};

/// One saved version to store. Text fields are borrowed from the import file.
pub struct VersionRow<'a> {
    pub version_number: i64,
    pub label: Option<&'a str>,
    pub canvas_data: &'a str,
    pub canvas_hash: Option<&'a str>,
    pub saver_key: Option<&'a str>,
    pub saver_signature: Option<&'a str>,
    pub created_at: &'a str,
}

/// One clinical annotation to store for a person on a pedigree.
pub struct AnnotationRow<'a> {
    pub node_id: &'a str,
    pub hpo_terms: Option<&'a str>,
    pub omim_ids: Option<&'a str>,
    pub variant_hgvs: Option<&'a str>,
    pub test_results: Option<&'a str>,
    pub clinical_notes: Option<&'a str>,
    pub affected_status: &'a str,
    pub carrier_status: &'a str,
}

/// Inserts a pedigree row and returns the new ID.
pub fn insert_pedigree(
    conn: &Connection,
    title: &str,
    canvas_data: Option<&str>,
    canvas_hash: Option<&str>,
    notes: Option<&str>,
    creator_key: Option<&str>,
    creator_signature: Option<&str>,
) -> Result<i64, String> {
    conn.execute(
        "INSERT INTO pedigrees (title, canvas_data, canvas_hash, notes,
         creator_key, creator_signature, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'), datetime('now'))",
        params![
            title,
            canvas_data,
            canvas_hash,
            notes,
            creator_key,
            creator_signature,
        ],
    )
    .map_err(|e| format!("Failed to insert pedigree: {}", e))?;

    Ok(conn.last_insert_rowid())
}

/// Inserts a pedigree version row and returns the new ID.
pub fn insert_version(conn: &Connection, pedigree_id: i64, row: &VersionRow<'_>) -> Result<i64, String> {
    conn.execute(
        "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data,
         canvas_hash, saver_key, saver_signature, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            pedigree_id,
            row.version_number,
            row.label,
            row.canvas_data,
            row.canvas_hash,
            row.saver_key,
            row.saver_signature,
            row.created_at,
        ],
    )
    .map_err(|e| format!("Failed to insert version {}: {}", row.version_number, e))?;

    Ok(conn.last_insert_rowid())
}

/// Inserts a node annotation row.
pub fn insert_node_annotation(conn: &Connection, pedigree_id: i64, row: &AnnotationRow<'_>) -> Result<(), String> {
    conn.execute(
        "INSERT INTO pedigree_node_annotations (pedigree_id, node_id, hpo_terms, omim_ids,
         variant_hgvs, test_results, clinical_notes, affected_status, carrier_status,
         created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, datetime('now'), datetime('now'))",
        params![
            pedigree_id,
            row.node_id,
            row.hpo_terms,
            row.omim_ids,
            row.variant_hgvs,
            row.test_results,
            row.clinical_notes,
            row.affected_status,
            row.carrier_status,
        ],
    )
    .map_err(|e| format!("Failed to insert annotation for node {}: {}", row.node_id, e))?;

    Ok(())
}

/// Inserts a phenotype row.
pub fn insert_phenotype(
    conn: &Connection,
    pedigree_id: i64,
    condition_name: &str,
    omim_id: Option<&str>,
    hpo_terms: Option<&str>,
    inheritance_mode: Option<&str>,
    notes: Option<&str>,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO pedigree_phenotypes (pedigree_id, condition_name, omim_id, hpo_terms,
         inheritance_mode, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))",
        params![pedigree_id, condition_name, omim_id, hpo_terms, inheritance_mode, notes],
    )
    .map_err(|e| format!("Failed to insert phenotype '{}': {}", condition_name, e))?;

    Ok(())
}

/// Logs an activity entry.
pub fn log_activity(
    conn: &Connection,
    action: &str,
    subject: &str,
    actor_key: Option<&str>,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO activity_log (action, subject, actor_key, timestamp)
         VALUES (?1, ?2, ?3, datetime('now'))",
        params![action, subject, actor_key],
    )
    .map_err(|e| format!("Failed to log activity: {}", e))?;

    Ok(())
}
