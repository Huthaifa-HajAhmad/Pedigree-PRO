// Pedigree PRO — Share Links (desktop side)
//
// Builds the JSON that goes into a share link and writes the share log.
// The frontend encrypts the JSON and uploads it through relay.rs.

use rusqlite::{params, Connection};
use serde::Deserialize;
use std::sync::Mutex;
use tauri::State;

use crate::export::build_ppro_export;
use crate::AppState;

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ShareAction {
    Shared,
    Revoked,
}

impl ShareAction {
    fn as_str(self) -> &'static str {
        match self {
            ShareAction::Shared => "shared",
            ShareAction::Revoked => "revoked",
        }
    }
}

/// Earlier versions are left out unless asked for, because the sender does not
/// see them on the chart being shared.
fn build_share_json(
    db: &Mutex<Connection>,
    pedigree_id: i64,
    exporter_key: &str,
    sender_name: Option<String>,
    include_versions: bool,
) -> Result<String, String> {
    let mut export = build_ppro_export(db, pedigree_id, exporter_key)?;
    if let Some(pedigree) = export.pedigree.as_mut().filter(|_| !include_versions) {
        pedigree.version_history.clear();
    }
    export.provenance.exported_by_name = sender_name;
    serde_json::to_string(&export).map_err(|e| format!("Failed to serialize share: {}", e))
}

fn insert_share_event(
    conn: &Connection,
    pedigree_id: i64,
    action: ShareAction,
    recipient_public_key: Option<&str>,
    encrypted_by_key: &str,
) -> Result<(), String> {
    conn.execute(
        "INSERT INTO share_log (pedigree_id, action, recipient_public_key, encrypted_by_key)
         VALUES (?1, ?2, ?3, ?4)",
        params![
            pedigree_id,
            action.as_str(),
            recipient_public_key,
            encrypted_by_key
        ],
    )
    .map(|_| ())
    .map_err(|e| format!("Failed to write share log: {}", e))
}

#[tauri::command(rename_all = "snake_case")]
pub fn share_pedigree(
    state: State<AppState>,
    pedigree_id: i64,
    exporter_key: String,
    sender_name: Option<String>,
    include_versions: Option<bool>,
) -> Result<String, String> {
    build_share_json(
        &state.db,
        pedigree_id,
        &exporter_key,
        sender_name,
        include_versions.unwrap_or(false),
    )
}

/// Adds a line to the share log, the audit trail of who shared what.
#[tauri::command(rename_all = "snake_case")]
pub fn log_share_event(
    state: State<AppState>,
    pedigree_id: i64,
    action: ShareAction,
    recipient_public_key: Option<String>,
    encrypted_by_key: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    insert_share_event(
        &conn,
        pedigree_id,
        action,
        recipient_public_key.as_deref(),
        &encrypted_by_key,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::import_native::{import_pedigree_ppro, tests::setup_in_memory_db};

    fn db_with_signed_pedigree() -> (Mutex<Connection>, i64) {
        let db = setup_in_memory_db();
        let golden = include_str!("../../src/test/fixtures/golden-signed.ppro.json");
        let id = import_pedigree_ppro(&db, golden, "importer_pk").unwrap();
        db.lock()
            .unwrap()
            .execute(
                "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data)
                 VALUES (?1, 1, 'Old draft', '{\"nodes\":[],\"edges\":[]}')",
                params![id],
            )
            .unwrap();
        (db, id)
    }

    fn share(db: &Mutex<Connection>, id: i64, include_versions: bool) -> serde_json::Value {
        let name = Some("Dr. Ada Example".to_string());
        let json = build_share_json(db, id, "sender_pk", name, include_versions).unwrap();
        serde_json::from_str(&json).unwrap()
    }

    #[test]
    fn share_leaves_out_earlier_versions_unless_asked() {
        let (db, id) = db_with_signed_pedigree();
        let count = |v: serde_json::Value| {
            v["pedigree"]["version_history"]
                .as_array()
                .map(Vec::len)
                .unwrap()
        };
        assert_eq!(count(share(&db, id, false)), 0);
        assert_eq!(count(share(&db, id, true)), 2);
    }

    #[test]
    fn share_names_the_sender_and_a_file_export_does_not() {
        let (db, id) = db_with_signed_pedigree();
        let provenance = &share(&db, id, false)["provenance"];
        assert_eq!(provenance["exported_by_key"], "sender_pk");
        assert_eq!(provenance["exported_by_name"], "Dr. Ada Example");

        let file = crate::export::export_pedigree_ppro_inner(&db, id, "me").unwrap();
        assert!(!file.contains("exported_by_name"));
        assert!(file.contains("Old draft"));
    }

    #[test]
    fn a_signed_pedigree_can_be_shared_and_saved_again() {
        let (db, id) = db_with_signed_pedigree();
        let json = build_share_json(&db, id, "sender_pk", None, false).unwrap();
        let recipient = setup_in_memory_db();
        let saved = import_pedigree_ppro(&recipient, &json, "recipient_pk").unwrap();
        let signature: Option<String> = recipient
            .lock()
            .unwrap()
            .query_row(
                "SELECT creator_signature FROM pedigrees WHERE id = ?1",
                params![saved],
                |row| row.get(0),
            )
            .unwrap();
        assert!(signature.is_some());
    }

    #[test]
    fn share_events_are_written_to_the_log() {
        let (db, id) = db_with_signed_pedigree();
        let conn = db.lock().unwrap();
        insert_share_event(
            &conn,
            id,
            ShareAction::Shared,
            Some("recipient_pk"),
            "sender_pk",
        )
        .unwrap();
        insert_share_event(&conn, id, ShareAction::Revoked, None, "sender_pk").unwrap();

        let mut stmt = conn
            .prepare(
                "SELECT action, recipient_public_key, encrypted_by_key FROM share_log ORDER BY id",
            )
            .unwrap();
        let rows: Vec<(String, Option<String>, String)> = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(
            rows,
            vec![
                (
                    "shared".into(),
                    Some("recipient_pk".into()),
                    "sender_pk".into()
                ),
                ("revoked".into(), None, "sender_pk".into()),
            ]
        );
    }
}
