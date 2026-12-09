// Pedigree PRO — Encrypted Export Module
//
// Implements the .ppro export format (ADR-004 §4.3) with cryptographic
// provenance. Exports are JSON documents containing pedigree data,
// annotations, phenotypes, version history, and Ed25519 signatures.
//
// The format types live in ppro_format.rs; the database reads live in export/load.rs.
//
// IMPORTANT: Pedigree import logic has been split into:
//   - import_native.rs  — Native .ppro import (current program files)

mod load;

use crate::ppro_format::{PproExport, PproPedigreeData, PproProvenance};
use crate::AppState;
use std::sync::Mutex;
use tauri::State;

/// Exports a pedigree to the .ppro JSON format.
///
/// Serializes the pedigree record, its version history, clinical annotations,
/// and phenotypes into a structured JSON document with cryptographic provenance.
/// Core export logic (not a Tauri command — callable from other Rust code).
pub fn export_pedigree_ppro_inner(
    db: &Mutex<rusqlite::Connection>,
    pedigree_id: i64,
    exporter_key: &str,
) -> Result<String, String> {
    let conn = db.lock().map_err(|e| e.to_string())?;

    let stored = load::load_pedigree(&conn, pedigree_id)?;
    let version_history = load::load_version_history(&conn, pedigree_id)?;
    let node_annotations = load::load_node_annotations(&conn, pedigree_id)?;
    let phenotypes = load::load_phenotypes(&conn, pedigree_id)?;

    let canvas_data: Option<serde_json::Value> = stored
        .canvas_data
        .as_deref()
        .and_then(|d| serde_json::from_str(d).ok());

    let export = PproExport {
        format_version: "1.0".to_string(),
        export_type: "pedigree".to_string(),
        pedigree: Some(PproPedigreeData {
            title: stored.title,
            canvas_data,
            canvas_hash: stored.canvas_hash,
            notes: stored.notes,
            node_annotations,
            phenotypes,
            version_history,
        }),
        provenance: PproProvenance {
            creator_key: stored.creator_key.unwrap_or_default(),
            creator_signature: stored.creator_signature,
            exported_at: chrono::Utc::now().to_rfc3339(),
            exported_by_key: exporter_key.to_string(),
            export_signature: None, // Frontend signs the export before writing to disk
        },
    };

    serde_json::to_string_pretty(&export)
        .map_err(|e| format!("Failed to serialize export: {}", e))
}

/// Tauri command wrapper for export_pedigree_ppro.
#[tauri::command(rename_all = "snake_case")]
pub fn export_pedigree_ppro(
    state: State<AppState>,
    pedigree_id: i64,
    exporter_key: String,
) -> Result<String, String> {
    export_pedigree_ppro_inner(state.db_mutex()?, pedigree_id, &exporter_key)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use crate::import_native::import_pedigree_ppro;

    const SOURCE: &str = r#"{
        "format_version": "1.0",
        "export_type": "pedigree",
        "pedigree": {
            "title": "Family",
            "canvas_data": {"nodes": [{"id": "n1"}], "edges": []},
            "canvas_hash": null,
            "notes": "a note",
            "node_annotations": [
                {"node_id": "n1", "affected_status": "affected", "carrier_status": "unknown"}
            ],
            "phenotypes": [
                {"condition_name": "Cystic fibrosis", "omim_id": "219700", "hpo_terms": null,
                 "inheritance_mode": "AR", "notes": null}
            ],
            "version_history": [
                {"version_number": 1, "label": "v1", "canvas_data": "{}", "canvas_hash": null,
                 "saver_key": null, "saver_signature": null, "created_at": "2026-01-01T00:00:00Z"}
            ]
        },
        "provenance": {
            "creator_key": "",
            "creator_signature": null,
            "exported_at": "2026-01-01T00:00:00Z",
            "exported_by_key": "",
            "export_signature": null
        }
    }"#;

    fn migrated_db() -> Mutex<rusqlite::Connection> {
        let conn = rusqlite::Connection::open_in_memory().unwrap();
        run_migrations(&conn).unwrap();
        Mutex::new(conn)
    }

    fn count_rows(db: &Mutex<rusqlite::Connection>, table: &str) -> i64 {
        db.lock()
            .unwrap()
            .query_row(&format!("SELECT COUNT(*) FROM {}", table), [], |row| row.get(0))
            .unwrap()
    }

    #[test]
    fn an_exported_pedigree_imports_back_with_its_title_versions_annotations_and_phenotypes() {
        let source = migrated_db();
        let original = import_pedigree_ppro(&source, SOURCE, Some("importer")).expect("source import");
        let json = export_pedigree_ppro_inner(&source, original.pedigree_id, "exporter").expect("export");

        let target = migrated_db();
        let outcome = import_pedigree_ppro(&target, &json, Some("importer")).expect("round-trip import");

        assert!(!outcome.duplicate);
        let title: String = target
            .lock()
            .unwrap()
            .query_row("SELECT title FROM pedigrees WHERE id = ?1", [outcome.pedigree_id], |row| row.get(0))
            .unwrap();
        assert_eq!(title, "Family");
        assert_eq!(count_rows(&target, "pedigree_versions"), 1);
        assert_eq!(count_rows(&target, "pedigree_node_annotations"), 1);
        assert_eq!(count_rows(&target, "pedigree_phenotypes"), 1);
    }
}
