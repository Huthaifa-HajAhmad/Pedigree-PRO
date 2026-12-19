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
    pub canvas_data: Option<Box<serde_json::value::RawValue>>,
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

fn compact_raw_json(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut in_string = false;
    let mut escaped = false;
    for ch in raw.chars() {
        if in_string {
            out.push(ch);
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_string = false;
            }
        } else if !ch.is_ascii_whitespace() {
            if ch == '"' {
                in_string = true;
            }
            out.push(ch);
        }
    }
    out
}

fn canonical_json_value(v: &serde_json::Value) -> String {
    fn sort_val(val: &serde_json::Value) -> serde_json::Value {
        match val {
            serde_json::Value::Array(arr) => {
                serde_json::Value::Array(arr.iter().map(sort_val).collect())
            }
            serde_json::Value::Object(map) => {
                let sorted: std::collections::BTreeMap<String, serde_json::Value> =
                    map.iter().map(|(k, v)| (k.clone(), sort_val(v))).collect();
                serde_json::to_value(sorted).unwrap_or_else(|_| val.clone())
            }
            other => other.clone(),
        }
    }
    serde_json::to_string(&sort_val(v)).unwrap_or_default()
}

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

    let pedigree = export.pedigree.ok_or("No pedigree data in export file")?;

    // Compact the raw JSON slice without reordering object keys so hashes computed
    // by JS `JSON.stringify` match byte-for-byte on desktop as well as browser.
    let canvas_data_str = pedigree
        .canvas_data
        .as_ref()
        .map(|raw| compact_raw_json(raw.get()));
    let computed_hash = canvas_data_str
        .as_deref()
        .map(|d| signatures::hash_sha256(d.as_bytes()));

    let mut hash_candidates: Vec<String> = Vec::new();
    if let Some(ref h) = computed_hash {
        hash_candidates.push(h.clone());
    }
    if let Some(ref raw_str) = canvas_data_str {
        if let Ok(parsed_val) = serde_json::from_str::<serde_json::Value>(raw_str) {
            let canon_hash = signatures::hash_sha256(canonical_json_value(&parsed_val).as_bytes());
            if !hash_candidates.contains(&canon_hash) {
                hash_candidates.push(canon_hash);
            }
        }
    }

    let mut creator_signature = export.provenance.creator_signature.clone();
    if let (Some(claimed), Some(sig)) = (&pedigree.canvas_hash, &creator_signature) {
        if !export.provenance.creator_key.is_empty() {
            if !hash_candidates.iter().any(|c| c == claimed) {
                return Err(
                    "Export integrity check failed: the pedigree canvas does not match its recorded hash"
                        .to_string(),
                );
            }
            let valid =
                signatures::verify(claimed.as_bytes(), sig, &export.provenance.creator_key)?;
            if !valid {
                return Err(
                    "Export signature verification failed: the .ppro file may have been tampered with"
                        .to_string(),
                );
            }
        } else {
            creator_signature = None;
        }
    }

    // Keep creator_signature only if the stored canvas_data_str hashes directly to the claimed hash.
    if matches!(
        (&pedigree.canvas_hash, &computed_hash),
        (Some(claimed), Some(computed)) if claimed != computed
    ) || export.provenance.creator_key.is_empty()
    {
        creator_signature = None;
    }

    // Verify the export signature against the payload hash candidates.
    if let Some(ref sig) = export.provenance.export_signature {
        let mut valid_any = false;
        let candidates_or_empty = if hash_candidates.is_empty() {
            vec![String::new()]
        } else {
            hash_candidates.clone()
        };
        for h in &candidates_or_empty {
            let sig_payload = format!(
                "{}||{}||{}",
                h,
                export.provenance.exported_at,
                0_i64, // pedigree_id is not known at import time
            );
            if signatures::verify(
                sig_payload.as_bytes(),
                sig,
                &export.provenance.exported_by_key,
            )? {
                valid_any = true;
                break;
            }
        }
        if !valid_any {
            return Err(
                "Export signature verification failed: the .ppro file may have been tampered with"
                    .to_string(),
            );
        }
    }

    let mut conn = db.lock().map_err(|e| e.to_string())?;
    let tx = conn
        .transaction()
        .map_err(|e| format!("Failed to start import transaction: {}", e))?;

    // Insert pedigree row
    let new_pedigree_id = import_common::insert_pedigree(
        &tx,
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
            &tx,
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
            &tx,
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
            &tx,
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
        &tx,
        "imported",
        &format!("{} (from .ppro)", pedigree.title),
        Some(importer_key),
    )?;

    tx.commit()
        .map_err(|e| format!("Failed to commit import transaction: {}", e))?;

    Ok(new_pedigree_id)
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    pub(crate) fn setup_in_memory_db() -> Mutex<Connection> {
        let conn = Connection::open_in_memory().unwrap();
        for sql in [
            include_str!("../../../../lib/db/migrations/001_initial.sql"),
            include_str!("../../../../lib/db/migrations/002_clinical_annotations.sql"),
            include_str!("../../../../lib/db/migrations/003_drop_deprecated_columns.sql"),
            include_str!("../../../../lib/db/migrations/004_share_log.sql"),
            include_str!("../../../../lib/db/migrations/005_share_links.sql"),
            include_str!("../../../../lib/db/migrations/006_nodes_couple_counts.sql"),
            include_str!("../../../../lib/db/migrations/007_patients_clinician_key_index.sql"),
            include_str!("../../../../lib/db/migrations/008_colleagues.sql"),
        ] {
            conn.execute_batch(sql).unwrap();
        }
        Mutex::new(conn)
    }

    #[test]
    fn imports_golden_signed_ppro_preserving_exact_hash_and_signature() {
        let db = setup_in_memory_db();
        let golden = include_str!("../../src/test/fixtures/golden-signed.ppro.json");
        let parsed: serde_json::Value = serde_json::from_str(golden).unwrap();
        let expected_hash = parsed["pedigree"]["canvas_hash"]
            .as_str()
            .unwrap()
            .to_string();
        let expected_sig = parsed["provenance"]["creator_signature"]
            .as_str()
            .unwrap()
            .to_string();

        let id = import_pedigree_ppro(&db, golden, "importer_pk").unwrap();
        let conn = db.lock().unwrap();
        let (stored_hash, stored_sig): (Option<String>, Option<String>) = conn
            .query_row(
                "SELECT canvas_hash, creator_signature FROM pedigrees WHERE id = ?1",
                rusqlite::params![id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .unwrap();
        assert_eq!(stored_hash.as_deref(), Some(expected_hash.as_str()));
        assert_eq!(stored_sig.as_deref(), Some(expected_sig.as_str()));
    }

    #[test]
    fn rejects_golden_tampered_ppro_and_rehashed_forgery() {
        let db = setup_in_memory_db();
        let tampered = include_str!("../../src/test/fixtures/golden-tampered.ppro.json");
        let err = import_pedigree_ppro(&db, tampered, "importer_pk").unwrap_err();
        assert!(
            err.contains("does not match its recorded hash"),
            "unexpected error: {err}"
        );

        let mut val: serde_json::Value = serde_json::from_str(tampered).unwrap();
        let reserialized = serde_json::to_string(&val["pedigree"]["canvas_data"]).unwrap();
        let new_hash = signatures::hash_sha256(reserialized.as_bytes());
        val["pedigree"]["canvas_hash"] = serde_json::Value::String(new_hash);
        let forged = serde_json::to_string(&val).unwrap();
        let err2 = import_pedigree_ppro(&db, &forged, "importer_pk").unwrap_err();
        assert!(
            err2.contains("signature verification failed"),
            "unexpected error: {err2}"
        );
    }

    #[test]
    fn imports_ppro_with_interview_fields_preserving_raw_bytes_and_signature() {
        use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
        use ed25519_dalek::{Signer, SigningKey};

        let db = setup_in_memory_db();
        let (pub_b64, priv_b64) = signatures::generate_keypair();
        let priv_bytes: [u8; 32] = URL_SAFE_NO_PAD
            .decode(&priv_b64)
            .unwrap()
            .try_into()
            .unwrap();
        let signing_key = SigningKey::from_bytes(&priv_bytes);

        let raw_canvas = r#"{"nodes":[{"id":"p1","type":"female","affected":true,"carrier":false,"deceased":false,"proband":true,"label":"Proband","age":"31","x":100,"y":100,"isPlaceholder":false,"features":[{"id":"f1","text":"Hearing loss","hpoId":"HP:0000407","onsetAge":"14"}],"interview":{"statusUnknown":false,"statusAsked":true,"sexUnknown":false,"sibsAsked":"done"}},{"id":"p2","type":"male","affected":false,"carrier":false,"deceased":false,"proband":false,"label":"","age":"","x":240,"y":100,"isPlaceholder":true,"features":[],"interview":{"statusUnknown":true,"statusAsked":false,"sexUnknown":true,"sibsAsked":"none"}},{"id":"p3","type":"female","affected":false,"carrier":false,"deceased":false,"proband":false,"label":"Aunt","age":"","x":380,"y":100,"interview":{}}],"edges":[{"id":"e1","type":"couple","sourceId":"p1","targetId":"p2"}],"annotations":[],"familyFeatureChips":[{"text":"Hearing loss","hpoId":"HP:0000407"}]}"#;
        let canvas_hash = signatures::hash_sha256(raw_canvas.as_bytes());
        let signature = URL_SAFE_NO_PAD.encode(signing_key.sign(canvas_hash.as_bytes()).to_bytes());
        let ppro_str = format!(
            r#"{{"format_version":"1.0","export_type":"pedigree","pedigree":{{"title":"Interview Rust Round-Trip","canvas_data":{raw_canvas},"canvas_hash":"{canvas_hash}","notes":null,"node_annotations":[],"phenotypes":[],"version_history":[]}},"provenance":{{"creator_key":"{pub_b64}","creator_signature":"{signature}","exported_at":"2026-12-14T12:00:00Z","exported_by_key":"{pub_b64}","export_signature":null}}}}"#
        );

        let id = import_pedigree_ppro(&db, &ppro_str, "importer_pk").unwrap();
        let conn = db.lock().unwrap();
        let (stored_canvas, stored_hash, stored_sig): (
            Option<String>,
            Option<String>,
            Option<String>,
        ) = conn
            .query_row(
                "SELECT canvas_data, canvas_hash, creator_signature FROM pedigrees WHERE id = ?1",
                rusqlite::params![id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();

        assert_eq!(stored_canvas.as_deref(), Some(raw_canvas));
        assert_eq!(stored_hash.as_deref(), Some(canvas_hash.as_str()));
        assert_eq!(stored_sig.as_deref(), Some(signature.as_str()));
    }
}
