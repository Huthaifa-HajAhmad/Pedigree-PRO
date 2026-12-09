// Tests for share links whose payload is inside the link (offline links), and for the
// share page's view of them.

use super::*;
use crate::signatures::generate_keypair;

#[test]
fn a_stored_short_code_resolves_to_its_token() {
    let db = migrated_db();
    let conn = db.lock().unwrap();
    conn.execute("INSERT INTO share_links (short_code, token) VALUES ('Zq9Zq9Zq', 'stored-token')", [])
        .unwrap();
    assert_eq!(resolve_token(&conn, "Zq9Zq9Zq", None).unwrap().as_deref(), Some("stored-token"));
}

#[test]
fn an_unknown_short_code_falls_back_to_the_fragment_token() {
    let db = migrated_db();
    let conn = db.lock().unwrap();
    let token = resolve_token(&conn, "Zq9Zq9Zq", Some("token=from-link&key=k")).unwrap();
    assert_eq!(token.as_deref(), Some("from-link"));
}

#[test]
fn an_unknown_short_code_without_a_fragment_token_is_not_found() {
    let db = migrated_db();
    let conn = db.lock().unwrap();
    assert_eq!(resolve_token(&conn, "Zq9Zq9Zq", None).unwrap(), None);
}

#[test]
fn a_long_token_is_used_as_it_is() {
    let db = migrated_db();
    let conn = db.lock().unwrap();
    let token = "H4sIAAAAAAAACgXBRxKiSgAAAAAA";
    assert_eq!(resolve_token(&conn, token, None).unwrap().as_deref(), Some(token));
}

#[test]
fn the_desktop_imports_a_browser_symmetric_link_from_its_fragment() {
    let link = fixture().symmetric;
    let db = migrated_db();

    let outcome = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&link.fragment))).unwrap();

    assert!(!outcome.duplicate);
    assert_eq!(title_of(&db, outcome.pedigree_id), link.title);
}

#[test]
fn importing_the_same_browser_link_again_reports_a_duplicate() {
    let link = fixture().symmetric;
    let db = migrated_db();
    let first = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&link.fragment))).unwrap();

    let second = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&link.fragment))).unwrap();

    assert!(second.duplicate);
    assert_eq!(second.pedigree_id, first.pedigree_id);
}

#[test]
fn the_desktop_imports_a_browser_sealed_link_with_the_recipient_key() {
    let link = fixture().sealed;
    let db = db_with_profile_key("fixture-recipient", &link.private_key);

    let outcome = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&link.fragment))).unwrap();

    assert_eq!(title_of(&db, outcome.pedigree_id), link.title);
}

#[test]
fn a_sealed_link_is_refused_when_no_profile_holds_the_recipient_key() {
    let link = fixture().sealed;
    let db = db_with_profile_key("unrelated", &generate_keypair().1);

    let err = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&link.fragment))).unwrap_err();

    assert_eq!(err, WRONG_KEY_MESSAGE);
}

#[test]
fn a_symmetric_link_without_its_key_is_refused_with_the_wrong_key_message() {
    let link = fixture().symmetric;
    let token = fragment_param(Some(&link.fragment), "token").unwrap();
    let db = migrated_db();

    let err = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, Some(&format!("token={token}")))).unwrap_err();

    assert_eq!(err, WRONG_KEY_MESSAGE);
}

#[test]
fn an_unknown_short_code_with_no_fragment_reports_not_found() {
    let db = migrated_db();

    let err = block_on(import_shared_link(&db, "Zq9Zq9Zq", None, None)).unwrap_err();

    assert_eq!(err, SHORT_CODE_NOT_FOUND_MESSAGE);
}

#[test]
fn the_share_view_of_a_symmetric_link_has_no_decrypt_error() {
    let link = fixture().symmetric;
    let db = migrated_db();

    let view = block_on(decode_shared_view(&db, "Zq9Zq9Zq", Some(&link.fragment))).unwrap();

    assert!(!view.encrypted);
    assert_eq!(view.title, link.title);
    let json = serde_json::to_value(&view).unwrap();
    assert!(json.get("decryptError").is_none());
}

#[test]
fn the_share_view_reports_the_wrong_key_message_for_a_sealed_link() {
    let link = fixture().sealed;
    let db = db_with_profile_key("unrelated", &generate_keypair().1);

    let view = block_on(decode_shared_view(&db, "Zq9Zq9Zq", Some(&link.fragment))).unwrap();

    assert!(view.encrypted);
    assert_eq!(view.decrypt_error.as_deref(), Some(WRONG_KEY_MESSAGE));
    assert_eq!(view.title, "");
}

#[test]
fn a_desktop_offline_link_with_its_token_in_the_path_opens_with_its_key() {
    let link = fixture().symmetric;
    let token = fragment_param(Some(&link.fragment), "token").unwrap();
    let key = fragment_param(Some(&link.fragment), "key").unwrap();
    let db = migrated_db();

    let outcome = block_on(import_shared_link(&db, &token, None, Some(&format!("key={key}")))).unwrap();

    assert_eq!(title_of(&db, outcome.pedigree_id), link.title);
}

#[test]
fn the_wrong_key_message_names_profiles_whose_key_could_not_be_read() {
    let db = migrated_db();
    let conn = db.lock().unwrap();
    conn.execute(
        "INSERT INTO local_profiles (id, display_name, public_key) VALUES ('p-damaged', 'Dr. Smith', 'pub')",
        [],
    )
    .unwrap();

    let message = wrong_key_message(&conn, &["p-damaged".to_string()]);

    assert_eq!(
        message,
        format!("{WRONG_KEY_MESSAGE} Could not read the private key of Dr. Smith. This share may be for that profile.")
    );
}

#[test]
fn the_wrong_key_message_is_plain_when_every_profile_key_could_be_read() {
    let db = migrated_db();
    let conn = db.lock().unwrap();

    assert_eq!(wrong_key_message(&conn, &[]), WRONG_KEY_MESSAGE);
}
