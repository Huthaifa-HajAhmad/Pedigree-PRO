// Tests for saved pedigree versions. See versions.rs.

use super::*;
use crate::db::migrations::run_migrations;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ed25519_dalek::{Signer, SigningKey};

fn migrated_db() -> Connection {
    let conn = Connection::open_in_memory().unwrap();
    run_migrations(&conn).unwrap();
    conn
}

fn canvas(nodes: usize, edge_types: &[&str]) -> String {
    let nodes: Vec<serde_json::Value> = (0..nodes)
        .map(|i| serde_json::json!({ "id": format!("n{}", i), "type": "male" }))
        .collect();
    let edges: Vec<serde_json::Value> = edge_types
        .iter()
        .enumerate()
        .map(|(i, t)| serde_json::json!({ "id": format!("e{}", i), "type": t }))
        .collect();
    serde_json::json!({ "nodes": nodes, "edges": edges }).to_string()
}

fn insert_pedigree(db: &Connection, canvas_data: &str, creator_signature: Option<&str>) -> i64 {
    db.execute(
        "INSERT INTO pedigrees (title, canvas_data, canvas_hash, creator_key, creator_signature)
         VALUES ('Test family', ?1, ?2, 'creator-key', ?3)",
        params![canvas_data, signatures::hash_sha256(canvas_data.as_bytes()), creator_signature],
    )
    .unwrap();
    db.last_insert_rowid()
}

fn insert_version(db: &Connection, pedigree_id: i64, version_number: i64, canvas_data: &str) -> i64 {
    let (nodes, couples) = count_nodes_and_couples(canvas_data);
    db.execute(
        "INSERT INTO pedigree_versions (pedigree_id, version_number, label, canvas_data, canvas_hash,
                                        thumbnail, saver_key, nodes_count, couple_count)
         VALUES (?1, ?2, ?3, ?4, ?5, 'thumb', 'saver-key', ?6, ?7)",
        params![
            pedigree_id,
            version_number,
            format!("v{}", version_number),
            canvas_data,
            signatures::hash_sha256(canvas_data.as_bytes()),
            nodes,
            couples,
        ],
    )
    .unwrap();
    db.last_insert_rowid()
}

fn creator_signature_of(db: &Connection, pedigree_id: i64) -> Option<String> {
    db.query_row(
        "SELECT creator_signature FROM pedigrees WHERE id = ?1",
        params![pedigree_id],
        |row| row.get(0),
    )
    .unwrap()
}

#[test]
fn couple_edge_types_are_the_partnership_edges() {
    let mut types = couple_edge_types().to_vec();
    types.sort();
    assert_eq!(types, ["consanguinity", "couple", "divorced", "separated"]);
}

#[test]
fn counts_every_partnership_edge_but_not_parent_child() {
    let canvas_data = canvas(3, &["couple", "consanguinity", "divorced", "separated", "parent-child"]);

    assert_eq!(count_nodes_and_couples(&canvas_data), (3, 4));
}

#[test]
fn counts_an_invalid_canvas_as_empty() {
    assert_eq!(count_nodes_and_couples("not json"), (0, 0));
}

#[test]
fn list_returns_newest_first_with_counts_and_thumbnail() {
    let db = migrated_db();
    let pedigree = insert_pedigree(&db, &canvas(2, &[]), None);
    insert_version(&db, pedigree, 1, &canvas(2, &[]));
    insert_version(&db, pedigree, 2, &canvas(5, &["couple"]));

    let rows = list_versions(&db, pedigree).unwrap();

    assert_eq!(rows.iter().map(|r| r.version_number).collect::<Vec<_>>(), [2, 1]);
    assert_eq!(rows[0].nodes_count, Some(5));
    assert_eq!(rows[0].couple_count, Some(1));
    assert_eq!(rows[0].thumbnail.as_deref(), Some("thumb"));
}

#[test]
fn get_returns_the_canvas_only_for_its_own_pedigree() {
    let db = migrated_db();
    let owner = insert_pedigree(&db, &canvas(1, &[]), None);
    let other = insert_pedigree(&db, &canvas(1, &[]), None);
    let version = insert_version(&db, owner, 1, &canvas(4, &[]));

    assert_eq!(get_version(&db, owner, version).unwrap().canvas_data, canvas(4, &[]));
    assert!(get_version(&db, other, version).is_err());
}

#[test]
fn delete_reports_whether_a_row_was_removed() {
    let db = migrated_db();
    let pedigree = insert_pedigree(&db, &canvas(1, &[]), None);
    let version = insert_version(&db, pedigree, 1, &canvas(1, &[]));

    assert_eq!(delete_version(&db, pedigree, version), Ok(true));
    assert_eq!(delete_version(&db, pedigree, version), Ok(false));
}

#[test]
fn restore_clears_the_signature_when_the_canvas_changes() {
    let db = migrated_db();
    let before = canvas(2, &[]);
    let pedigree = insert_pedigree(&db, &before, Some("signature-of-old-canvas"));
    let version = insert_version(&db, pedigree, 1, &before);
    db.execute(
        "UPDATE pedigrees SET canvas_data = ?1, canvas_hash = ?2, creator_signature = 'signature-of-new-canvas' WHERE id = ?3",
        params![canvas(3, &[]), signatures::hash_sha256(canvas(3, &[]).as_bytes()), pedigree],
    )
    .unwrap();

    restore_version(&db, pedigree, version, None).unwrap();

    assert_eq!(creator_signature_of(&db, pedigree), None);
}

#[test]
fn restore_keeps_the_signature_when_the_canvas_is_unchanged() {
    let db = migrated_db();
    let current = canvas(2, &[]);
    let pedigree = insert_pedigree(&db, &current, Some("signature-of-current-canvas"));
    let version = insert_version(&db, pedigree, 1, &current);

    restore_version(&db, pedigree, version, None).unwrap();

    assert_eq!(creator_signature_of(&db, pedigree).as_deref(), Some("signature-of-current-canvas"));
}

/// Signs a canvas hash the way the frontend does: the hash text, with a base64url private key.
fn sign_canvas_hash(canvas_hash: &str, private_key_b64: &str) -> String {
    let seed: [u8; 32] = URL_SAFE_NO_PAD
        .decode(private_key_b64)
        .unwrap()
        .try_into()
        .unwrap();
    let signature = SigningKey::from_bytes(&seed).sign(canvas_hash.as_bytes());
    URL_SAFE_NO_PAD.encode(signature.to_bytes())
}

/// A pedigree whose creator key is a real public key, so signatures can be checked.
fn insert_pedigree_for_creator(db: &Connection, canvas_data: &str, creator_key: &str) -> i64 {
    db.execute(
        "INSERT INTO pedigrees (title, canvas_data, canvas_hash, creator_key)
         VALUES ('Signed family', ?1, ?2, ?3)",
        params![canvas_data, signatures::hash_sha256(canvas_data.as_bytes()), creator_key],
    )
    .unwrap();
    db.last_insert_rowid()
}

#[test]
fn restore_stores_a_fresh_signature_that_verifies_for_the_restored_canvas() {
    let db = migrated_db();
    let (public_key, private_key) = signatures::generate_keypair();
    let original = canvas(2, &[]);
    let pedigree = insert_pedigree_for_creator(&db, &canvas(3, &[]), &public_key);
    let version = insert_version(&db, pedigree, 1, &original);
    let signature = sign_canvas_hash(&signatures::hash_sha256(original.as_bytes()), &private_key);

    restore_version(&db, pedigree, version, Some(signature.clone())).unwrap();

    assert_eq!(creator_signature_of(&db, pedigree), Some(signature));
}

#[test]
fn restore_drops_a_fresh_signature_made_by_someone_else() {
    let db = migrated_db();
    let (public_key, _) = signatures::generate_keypair();
    let (_, stranger_private_key) = signatures::generate_keypair();
    let original = canvas(2, &[]);
    let pedigree = insert_pedigree_for_creator(&db, &canvas(3, &[]), &public_key);
    let version = insert_version(&db, pedigree, 1, &original);
    let signature = sign_canvas_hash(&signatures::hash_sha256(original.as_bytes()), &stranger_private_key);

    restore_version(&db, pedigree, version, Some(signature)).unwrap();

    assert_eq!(creator_signature_of(&db, pedigree), None);
}

#[test]
fn restore_drops_a_fresh_signature_that_is_for_a_different_canvas() {
    let db = migrated_db();
    let (public_key, private_key) = signatures::generate_keypair();
    let original = canvas(2, &[]);
    let pedigree = insert_pedigree_for_creator(&db, &canvas(3, &[]), &public_key);
    let version = insert_version(&db, pedigree, 1, &original);
    let signature = sign_canvas_hash(&signatures::hash_sha256(canvas(3, &[]).as_bytes()), &private_key);

    restore_version(&db, pedigree, version, Some(signature)).unwrap();

    assert_eq!(creator_signature_of(&db, pedigree), None);
}
