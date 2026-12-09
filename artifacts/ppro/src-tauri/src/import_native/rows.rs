// Pedigree PRO — .ppro Import Rows
//
// Writes the rows that hang off an imported pedigree: its saved versions, clinical
// annotations and phenotypes.

use crate::import_common::{self, AnnotationRow, VersionRow};
use crate::ppro_format::{PproPedigreeData, PproVersionEntry};
use crate::signatures;
use rusqlite::Connection;

/// Writes the versions, annotations and phenotypes of an imported pedigree.
pub(super) fn insert_children(
    conn: &Connection,
    pedigree_id: i64,
    pedigree: &PproPedigreeData,
) -> Result<(), String> {
    insert_versions(conn, pedigree_id, &pedigree.version_history)?;
    insert_annotations(conn, pedigree_id, &pedigree.node_annotations)?;
    insert_phenotypes(conn, pedigree_id, &pedigree.phenotypes)
}

fn insert_versions(conn: &Connection, pedigree_id: i64, versions: &[PproVersionEntry]) -> Result<(), String> {
    for ver in versions {
        // Same rule as the head canvas: hash the stored bytes rather than the
        // hash the file claims, so a version entry cannot carry a hash that
        // describes some other canvas.
        let ver_hash = signatures::hash_sha256(ver.canvas_data.as_bytes());
        import_common::insert_version(
            conn,
            pedigree_id,
            &VersionRow {
                version_number: ver.version_number,
                label: ver.label.as_deref(),
                canvas_data: &ver.canvas_data,
                canvas_hash: Some(ver_hash.as_str()),
                saver_key: ver.saver_key.as_deref(),
                saver_signature: ver.saver_signature.as_deref(),
                created_at: &ver.created_at,
            },
        )?;
    }
    Ok(())
}

fn insert_annotations(conn: &Connection, pedigree_id: i64, annotations: &[serde_json::Value]) -> Result<(), String> {
    for ann in annotations {
        let node_id = ann["node_id"].as_str().unwrap_or_default();
        if node_id.is_empty() {
            continue;
        }
        import_common::insert_node_annotation(
            conn,
            pedigree_id,
            &AnnotationRow {
                node_id,
                hpo_terms: ann["hpo_terms"].as_str(),
                omim_ids: ann["omim_ids"].as_str(),
                variant_hgvs: ann["variant_hgvs"].as_str(),
                test_results: ann["test_results"].as_str(),
                clinical_notes: ann["clinical_notes"].as_str(),
                affected_status: ann["affected_status"].as_str().unwrap_or("unknown"),
                carrier_status: ann["carrier_status"].as_str().unwrap_or("unknown"),
            },
        )?;
    }
    Ok(())
}

fn insert_phenotypes(conn: &Connection, pedigree_id: i64, phenotypes: &[serde_json::Value]) -> Result<(), String> {
    for phe in phenotypes {
        let condition_name = phe["condition_name"].as_str().unwrap_or("Unknown");
        import_common::insert_phenotype(
            conn,
            pedigree_id,
            condition_name,
            phe["omim_id"].as_str(),
            phe["hpo_terms"].as_str(),
            phe["inheritance_mode"].as_str(),
            phe["notes"].as_str(),
        )?;
    }
    Ok(())
}
