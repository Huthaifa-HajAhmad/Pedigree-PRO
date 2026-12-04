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

use crate::import_common;
use crate::signatures;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::sync::Mutex;

// =============================================================================
// Format Type Definitions
// =============================================================================

#[derive(Debug, Serialize, Deserialize)]
pub struct PproExport {
    pub format_version: String,
    pub export_type: String,
    pub pedigree: Option<PproPedigreeData>,
    pub provenance: PproProvenance,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproPedigreeData {
    pub title: String,
    pub canvas_data: Option<serde_json::Value>,
    pub canvas_hash: Option<String>,
    pub notes: Option<String>,
    pub node_annotations: Vec<serde_json::Value>,
    pub phenotypes: Vec<serde_json::Value>,
    pub version_history: Vec<PproVersionEntry>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproVersionEntry {
    pub version_number: i64,
    pub label: Option<String>,
    pub canvas_data: String,
    pub canvas_hash: Option<String>,
    pub saver_key: Option<String>,
    pub saver_signature: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PproProvenance {
    pub creator_key: String,
    pub creator_signature: Option<String>,
    pub exported_at: String,
    pub exported_by_key: String,
    pub export_signature: Option<String>,
}

// =============================================================================
// Native .ppro Import
// =============================================================================

/// Imports a pedigree from .ppro JSON format into the local database.
///
/// Steps:
/// 1. Parse and validate the .ppro JSON
/// 2. Verify the export signature (if present) against the claimed exporter key
/// 3. Compute canvas_hash for the imported canvas_data
/// 4. Insert the pedigree row
/// 5. Insert version history entries
/// 6. Insert clinical annotations and phenotypes
/// 7. Log the import activity
///
/// Returns the newly-created pedigree ID.
pub fn import_pedigree_ppro(
    db: &Mutex<Connection>,
    ppro_json: &str,
    importer_key: &str,
) -> Result<i64, String> {
    let export: PproExport =
        serde_json::from_str(ppro_json).map_err(|e| format!("Invalid .ppro file: {}", e))?;

    // Validate format
    if export.format_version != "1.0" {
        return Err(format!(
            "Unsupported .ppro format version: {} (expected '1.0')",
            export.format_version
        ));
    }

    if export.export_type != "pedigree" {
        return Err(format!(
            "Unsupported export type: '{}' (expected 'pedigree')",
            export.export_type
        ));
    }

    let pedigree = export
        .pedigree
        .ok_or("No pedigree data in export file")?;

    // Serialise the canvas once. Every hash below is derived from this exact
    // string, which is also the string that gets stored, so `pedigrees.canvas_hash`
    // always describes the bytes on disk.
    let canvas_data_str = pedigree
        .canvas_data
        .as_ref()
        .map(|v| serde_json::to_string(v).unwrap_or_default());
    let computed_hash = canvas_data_str
        .as_deref()
        .map(|d| signatures::hash_sha256(d.as_bytes()));

    // A recorded hash is only a claim about the payload. A mismatch means either
    // the file was re-serialised by another runtime (map key order differs) or the
    // canvas was edited underneath the hash; the record is re-hashed below, so the
    // claim is never trusted for what we store.
    let hash_matches_canvas = matches!(
        (&pedigree.canvas_hash, &computed_hash),
        (Some(claimed), Some(computed)) if claimed == computed
    );

    // The creator signature covers the *original* serialisation of the canvas. It
    // is kept only when that same serialisation is what we store; otherwise the
    // record would advertise provenance that does not vouch for its own content.
    let mut creator_signature = export.provenance.creator_signature.clone();
    if let (Some(sig), Some(hash)) = (&creator_signature, &computed_hash) {
        if !hash_matches_canvas || export.provenance.creator_key.is_empty() {
            creator_signature = None;
        } else {
            let valid = signatures::verify(
                hash.as_bytes(),
                sig,
                &export.provenance.creator_key,
            )?;
            if !valid {
                return Err(
                    "Export signature verification failed: the .ppro file may have been tampered with"
                        .to_string(),
                );
            }
        }
    }

    // Verify the export signature over the hash we just computed for the payload,
    // never over the hash the file merely claims.
    if let Some(ref sig) = export.provenance.export_signature {
        let hash_for_sig = computed_hash.clone().unwrap_or_default();
        let sig_payload = format!(
            "{}||{}||{}",
            hash_for_sig,
            export.provenance.exported_at,
            0_i64, // pedigree_id is not known at import time
        );
        let valid = signatures::verify(
            sig_payload.as_bytes(),
            sig,
            &export.provenance.exported_by_key,
        )?;
        if !valid {
            return Err(
                "Export signature verification failed: the .ppro file may have been tampered with"
                    .to_string(),
            );
        }
    }

    let conn = db.lock().map_err(|e| e.to_string())?;

    // Insert pedigree row
    let new_pedigree_id = import_common::insert_pedigree(
        &conn,
        &pedigree.title,
        &canvas_data_str,
        &computed_hash,
        &pedigree.notes,
        &Some(export.provenance.creator_key.clone()),
        &creator_signature,
    )?;

    // Insert version history
    for ver in &pedigree.version_history {
        // Same rule as the head canvas: hash the stored bytes rather than the
        // hash the file claims, so a version entry cannot carry a hash that
        // describes some other canvas.
        let ver_hash = signatures::hash_sha256(ver.canvas_data.as_bytes());
        import_common::insert_version(
            &conn,
            new_pedigree_id,
            ver.version_number,
            &ver.label,
            &ver.canvas_data,
            &Some(ver_hash),
            &ver.saver_key,
            &ver.saver_signature,
            &ver.created_at,
        )?;
    }

    // Insert node annotations
    for ann in &pedigree.node_annotations {
        let node_id = ann["node_id"].as_str().unwrap_or_default();
        if node_id.is_empty() {
            continue;
        }
        import_common::insert_node_annotation(
            &conn,
            new_pedigree_id,
            node_id,
            &ann["hpo_terms"].as_str().map(|s| s.to_string()),
            &ann["omim_ids"].as_str().map(|s| s.to_string()),
            &ann["variant_hgvs"].as_str().map(|s| s.to_string()),
            &ann["test_results"].as_str().map(|s| s.to_string()),
            &ann["clinical_notes"].as_str().map(|s| s.to_string()),
            ann["affected_status"].as_str().unwrap_or("unknown"),
            ann["carrier_status"].as_str().unwrap_or("unknown"),
        )?;
    }

    // Insert phenotypes
    for phe in &pedigree.phenotypes {
        let condition_name = phe["condition_name"].as_str().unwrap_or("Unknown");
        import_common::insert_phenotype(
            &conn,
            new_pedigree_id,
            condition_name,
            &phe["omim_id"].as_str().map(|s| s.to_string()),
            &phe["hpo_terms"].as_str().map(|s| s.to_string()),
            &phe["inheritance_mode"].as_str().map(|s| s.to_string()),
            &phe["notes"].as_str().map(|s| s.to_string()),
        )?;
    }

    // Log activity
    import_common::log_activity(
        &conn,
        "imported",
        &format!("{} (from .ppro)", pedigree.title),
        Some(importer_key),
    )?;

    Ok(new_pedigree_id)
}