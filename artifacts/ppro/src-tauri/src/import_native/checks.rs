// Pedigree PRO — .ppro Import Checks
//
// Parses a .ppro file and checks it before anything is stored: the format version, the
// export type, and the signatures. A signature that does not verify stops the import.

use crate::ppro_format::{PproExport, PproPedigreeData, PproProvenance};
use crate::signatures;

const TAMPERED_MESSAGE: &str =
    "Export signature verification failed: the .ppro file may have been tampered with";

/// Parses a .ppro file and checks its format version and export type.
pub(super) fn parse_export(ppro_json: &str) -> Result<PproExport, String> {
    let export: PproExport =
        serde_json::from_str(ppro_json).map_err(|e| format!("Invalid .ppro file: {}", e))?;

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
    Ok(export)
}

/// The creator signature to store with the pedigree.
///
/// The signature covers the canvas text as the file wrote it. It is kept only when that
/// same text is what gets stored, and only when it verifies. A text mismatch drops it;
/// a signature that does not verify stops the import.
pub(super) fn creator_signature_to_store(
    pedigree: &PproPedigreeData,
    provenance: &PproProvenance,
    computed_hash: Option<&str>,
) -> Result<Option<String>, String> {
    let (Some(signature), Some(hash)) = (&provenance.creator_signature, computed_hash) else {
        return Ok(provenance.creator_signature.clone());
    };

    // A recorded hash is only a claim about the payload. A mismatch means either
    // the file was re-serialised by another runtime (map key order differs) or the
    // canvas was edited underneath the hash; the record is re-hashed, so the
    // claim is never trusted for what we store.
    let hash_matches_canvas = pedigree.canvas_hash.as_deref() == Some(hash);
    if !hash_matches_canvas || provenance.creator_key.is_empty() {
        return Ok(None);
    }

    if signatures::verify(hash.as_bytes(), signature, &provenance.creator_key)? {
        Ok(Some(signature.clone()))
    } else {
        Err(TAMPERED_MESSAGE.to_string())
    }
}

/// Checks the export signature, when the file has one. It covers the hash of the canvas
/// as this build computed it, never the hash the file claims.
pub(super) fn verify_export_signature(
    provenance: &PproProvenance,
    computed_hash: Option<&str>,
) -> Result<(), String> {
    let Some(signature) = &provenance.export_signature else {
        return Ok(());
    };
    // pedigree_id is not known at import time, so it is signed as 0.
    let sig_payload = format!(
        "{}||{}||{}",
        computed_hash.unwrap_or_default(),
        provenance.exported_at,
        0_i64,
    );
    if signatures::verify(sig_payload.as_bytes(), signature, &provenance.exported_by_key)? {
        Ok(())
    } else {
        Err(TAMPERED_MESSAGE.to_string())
    }
}

/// The two hashes a stored canvas may carry: the canvas text as it appears in the
/// file, and the canonical form (object keys sorted). The browser build accepts
/// the same two.
pub(super) fn canvas_hash_candidates(canvas: &serde_json::Value) -> [String; 2] {
    [
        signatures::hash_sha256(serde_json::to_string(canvas).unwrap_or_default().as_bytes()),
        signatures::hash_sha256(canonical_json(canvas).as_bytes()),
    ]
}

/// JSON text with object keys sorted, the same form the browser build hashes.
fn canonical_json(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::Object(map) => {
            let mut entries: Vec<_> = map.iter().collect();
            entries.sort_by(|a, b| a.0.cmp(b.0));
            let body: Vec<String> = entries
                .iter()
                .map(|(key, item)| {
                    format!("{}:{}", serde_json::to_string(key).unwrap_or_default(), canonical_json(item))
                })
                .collect();
            format!("{{{}}}", body.join(","))
        }
        serde_json::Value::Array(items) => {
            let body: Vec<String> = items.iter().map(canonical_json).collect();
            format!("[{}]", body.join(","))
        }
        other => serde_json::to_string(other).unwrap_or_default(),
    }
}
