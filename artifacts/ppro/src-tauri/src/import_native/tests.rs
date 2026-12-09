use super::*;
use crate::db::migrations::run_migrations;

const PPRO_IMPORT: &str = r#"{
        "format_version": "1.0",
        "export_type": "pedigree",
        "pedigree": {
            "title": "Imported family",
            "canvas_data": null,
            "canvas_hash": null,
            "notes": null,
            "node_annotations": [
                {"node_id": "n1", "affected_status": "affected", "carrier_status": "unknown", "clinical_notes": "note"}
            ],
            "phenotypes": [],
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

fn migrated_db() -> Mutex<Connection> {
    let conn = Connection::open_in_memory().unwrap();
    run_migrations(&conn).unwrap();
    Mutex::new(conn)
}

fn count_rows(db: &Mutex<Connection>, table: &str) -> i64 {
    db.lock()
        .unwrap()
        .query_row(&format!("SELECT COUNT(*) FROM {}", table), [], |row| row.get(0))
        .unwrap()
}

const PPRO_WITH_CANVAS: &str = r#"{
        "format_version": "1.0",
        "export_type": "pedigree",
        "pedigree": {
            "title": "Canvas family",
            "canvas_data": {"nodes": [{"id": "n1"}], "edges": []},
            "canvas_hash": null,
            "notes": null,
            "node_annotations": [],
            "phenotypes": [],
            "version_history": []
        },
        "provenance": {
            "creator_key": "",
            "creator_signature": null,
            "exported_at": "2026-01-01T00:00:00Z",
            "exported_by_key": "",
            "export_signature": null
        }
    }"#;

#[test]
fn importing_a_file_already_in_the_library_returns_the_existing_pedigree() {
    let db = migrated_db();
    let first = import_pedigree_ppro(&db, PPRO_WITH_CANVAS, Some("importer")).expect("first import");

    let second = import_pedigree_ppro(&db, PPRO_WITH_CANVAS, Some("importer")).expect("second import");

    assert!(!first.duplicate);
    assert!(second.duplicate);
    assert_eq!(second.pedigree_id, first.pedigree_id);
    assert_eq!(count_rows(&db, "pedigrees"), 1);
    assert_eq!(count_rows(&db, "activity_log"), 1);
}

#[test]
fn a_file_with_a_different_canvas_is_imported_as_a_new_pedigree() {
    let db = migrated_db();
    import_pedigree_ppro(&db, PPRO_WITH_CANVAS, Some("importer")).expect("first import");
    let other = PPRO_WITH_CANVAS.replace("\"n1\"", "\"n2\"");

    let outcome = import_pedigree_ppro(&db, &other, Some("importer")).expect("second import");

    assert!(!outcome.duplicate);
    assert_eq!(count_rows(&db, "pedigrees"), 2);
}

// The risk settings are part of the canvas. The desktop import keeps the canvas unchanged, so they must survive it.
#[test]
fn import_keeps_the_risk_settings_in_the_canvas() {
    let db = migrated_db();
    let with_risk = PPRO_WITH_CANVAS.replace(
        r#""canvas_data": {"nodes": [{"id": "n1"}], "edges": []}"#,
        r#""canvas_data": {"nodes": [{"id": "n1"}], "edges": [], "settings": {"risk": {"carrierFrequency": 0.02, "penetrance": 0.8}}}"#,
    );

    let id = import_pedigree_ppro(&db, &with_risk, Some("importer")).expect("import should succeed").pedigree_id;

    let stored: String = db
        .lock()
        .unwrap()
        .query_row("SELECT canvas_data FROM pedigrees WHERE id = ?1", [id], |row| row.get(0))
        .unwrap();
    let canvas: serde_json::Value = serde_json::from_str(&stored).unwrap();
    assert_eq!(canvas["settings"]["risk"]["carrierFrequency"], 0.02);
    assert_eq!(canvas["settings"]["risk"]["penetrance"], 0.8);
}

#[test]
fn import_stores_pedigree_versions_and_annotations() {
    let db = migrated_db();

    let id = import_pedigree_ppro(&db, PPRO_IMPORT, Some("importer")).expect("import should succeed").pedigree_id;

    assert!(id > 0);
    assert_eq!(count_rows(&db, "pedigrees"), 1);
    assert_eq!(count_rows(&db, "pedigree_versions"), 1);
    assert_eq!(count_rows(&db, "pedigree_node_annotations"), 1);
}

#[test]
fn import_keeps_the_file_creator_and_logs_the_importer() {
    use rusqlite::params;
    let db = migrated_db();
    let json = PPRO_IMPORT.replace("\"creator_key\": \"\"", "\"creator_key\": \"file-creator\"");

    let id = import_pedigree_ppro(&db, &json, Some("local-importer")).expect("import should succeed").pedigree_id;

    let (creator, actor): (String, String) = db
        .lock()
        .unwrap()
        .query_row(
            "SELECT p.creator_key, a.actor_key FROM pedigrees p, activity_log a
             WHERE p.id = ?1 AND a.action = 'imported'",
            params![id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .unwrap();
    assert_eq!(creator, "file-creator");
    assert_eq!(actor, "local-importer");
}

#[test]
fn failed_version_insert_leaves_no_pedigree_behind() {
    let db = migrated_db();
    db.lock()
        .unwrap()
        .execute_batch(
            "CREATE TRIGGER fail_version BEFORE INSERT ON pedigree_versions
             BEGIN SELECT RAISE(ABORT, 'forced failure'); END;",
        )
        .unwrap();

    let err = import_pedigree_ppro(&db, PPRO_IMPORT, Some("importer")).unwrap_err();

    assert!(err.contains("forced failure"), "unexpected error: {}", err);
    assert_eq!(count_rows(&db, "pedigrees"), 0);
    assert_eq!(count_rows(&db, "pedigree_node_annotations"), 0);
    assert_eq!(count_rows(&db, "activity_log"), 0);
}
