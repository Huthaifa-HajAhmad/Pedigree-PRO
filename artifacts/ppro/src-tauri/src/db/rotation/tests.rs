use super::*;
use crate::db::backup::backup_opens_with;
use crate::db::test_support::scratch_dir;
use std::cell::RefCell;

/// Writes a small encrypted database holding one marker row, so a test can check
/// that the data survives a re-key.
fn write_encrypted_marker_db(path: &std::path::Path, key: &[u8; KEY_LEN]) {
    let conn = ppro_database::open_encrypted(path, key).expect("create encrypted db");
    conn.execute_batch("CREATE TABLE marker (value TEXT); INSERT INTO marker VALUES ('kept');")
        .expect("write marker row");
}

#[test]
fn rotation_stops_when_the_key_file_exists_but_cannot_be_read() {
    let dir = scratch_dir();
    let unreadable_key_file = dir.join(KEY_FILE);
    // A folder where the key file should be: it exists, but it cannot be read as text.
    fs::create_dir_all(&unreadable_key_file).unwrap();

    assert!(current_secret_b64(None, &unreadable_key_file).is_err());
    assert_eq!(
        current_secret_b64(Some("keychain-secret".to_string()), &unreadable_key_file),
        Ok(Some("keychain-secret".to_string()))
    );
    fs::remove_dir_all(&dir).unwrap();
}

/// Creates the database at `app_dir/data.db` under `secret` and returns it open.
fn open_marker_db(app_dir: &Path, secret: &[u8]) -> Connection {
    let db_path = app_dir.join("data.db");
    let key = derive_key(secret, &get_or_create_device_id(&db_path).unwrap());
    write_encrypted_marker_db(&db_path, &key);
    ppro_database::open_encrypted(&db_path, &key).unwrap()
}

fn b64(secret: &[u8]) -> String {
    base64::engine::general_purpose::STANDARD.encode(secret)
}

#[test]
fn a_failed_rekey_keeps_the_old_key_and_removes_the_pending_file() {
    let app_dir = scratch_dir();
    let old_secret = b"old-rotation-secret";
    let conn = open_marker_db(&app_dir, old_secret);
    let device_id = get_or_create_device_id(&app_dir.join("data.db")).unwrap();
    // Another connection holds an exclusive lock, so the re-key cannot write.
    let locker = ppro_database::open_encrypted(&app_dir.join("data.db"), &derive_key(old_secret, &device_id)).unwrap();
    locker.execute_batch("BEGIN EXCLUSIVE;").unwrap();
    let saved = RefCell::new(0);
    let count_save = |_: &str| {
        *saved.borrow_mut() += 1;
        true
    };
    let keychain = Keychain { current: Some(b64(old_secret)), write: &count_save };

    let error = rotate_in(&app_dir, &conn, &keychain).expect_err("the re-key must fail");

    assert!(error.starts_with("Failed to rekey database"), "{error}");
    assert_eq!(*saved.borrow(), 0, "nothing is saved when the re-key fails");
    assert!(!app_dir.join(PENDING_KEY_FILE).exists());
    locker.execute_batch("ROLLBACK;").unwrap();
    drop(locker);
    assert!(backup_opens_with(&app_dir.join("data.db"), &derive_key(old_secret, &device_id)).is_ok());
    drop(conn);
    fs::remove_dir_all(&app_dir).unwrap();
}

#[test]
fn a_failed_final_save_keeps_the_pending_file_so_the_next_start_can_recover() {
    let app_dir = scratch_dir();
    let old_secret = b"old-rotation-secret";
    let conn = open_marker_db(&app_dir, old_secret);
    // A folder where the key file should be makes the file fallback fail, and the keychain refuses.
    fs::create_dir_all(app_dir.join(KEY_FILE)).unwrap();
    let refuse = |_: &str| false;
    let keychain = Keychain { current: Some(b64(old_secret)), write: &refuse };

    let error = rotate_in(&app_dir, &conn, &keychain).expect_err("the final save must fail");

    assert!(error.contains("could not be saved"), "{error}");
    // The database was re-keyed, so the pending secret must open it.
    let pending = read_key_file(&app_dir.join(PENDING_KEY_FILE)).unwrap().expect("the pending file is kept");
    let pending_secret = base64::engine::general_purpose::STANDARD.decode(pending.trim()).unwrap();
    let device_id = get_or_create_device_id(&app_dir.join("data.db")).unwrap();
    assert!(backup_opens_with(&app_dir.join("data.db"), &derive_key(&pending_secret, &device_id)).is_ok());
    drop(conn);
    fs::remove_dir_all(&app_dir).unwrap();
}

#[test]
fn a_failed_final_save_still_leaves_the_backups_on_the_new_key() {
    let app_dir = scratch_dir();
    let old_secret = b"old-rotation-secret";
    let conn = open_marker_db(&app_dir, old_secret);
    let device_id = get_or_create_device_id(&app_dir.join("data.db")).unwrap();
    let backup = app_dir.join("backups").join("data_backup_20000101_000001.db");
    fs::create_dir_all(backup.parent().unwrap()).unwrap();
    write_encrypted_marker_db(&backup, &derive_key(old_secret, &device_id));
    fs::create_dir_all(app_dir.join(KEY_FILE)).unwrap();
    let refuse = |_: &str| false;
    let keychain = Keychain { current: Some(b64(old_secret)), write: &refuse };

    rotate_in(&app_dir, &conn, &keychain).expect_err("the final save must fail");

    // The pending secret is the one the next start will use, so the backups must open with it.
    let pending = read_key_file(&app_dir.join(PENDING_KEY_FILE)).unwrap().expect("the pending file is kept");
    let pending_secret = base64::engine::general_purpose::STANDARD.decode(pending.trim()).unwrap();
    assert!(backup_opens_with(&backup, &derive_key(&pending_secret, &device_id)).is_ok());
    drop(conn);
    fs::remove_dir_all(&app_dir).unwrap();
}

#[test]
fn a_successful_rotation_saves_the_new_secret_and_removes_the_pending_file() {
    let app_dir = scratch_dir();
    let old_secret = b"old-rotation-secret";
    let conn = open_marker_db(&app_dir, old_secret);
    let saved = RefCell::new(Vec::new());
    let record = |secret: &str| {
        saved.borrow_mut().push(secret.to_string());
        true
    };
    let keychain = Keychain { current: Some(b64(old_secret)), write: &record };

    rotate_in(&app_dir, &conn, &keychain).expect("the rotation succeeds");

    let new_secret = base64::engine::general_purpose::STANDARD.decode(saved.borrow()[0].trim()).unwrap();
    let device_id = get_or_create_device_id(&app_dir.join("data.db")).unwrap();
    assert!(backup_opens_with(&app_dir.join("data.db"), &derive_key(&new_secret, &device_id)).is_ok());
    assert!(backup_opens_with(&app_dir.join("data.db"), &derive_key(old_secret, &device_id)).is_err());
    assert!(!app_dir.join(PENDING_KEY_FILE).exists());
    drop(conn);
    fs::remove_dir_all(&app_dir).unwrap();
}

#[test]
fn backups_and_safety_copies_are_rekeyed_so_they_open_with_the_new_key() {
    let dir = scratch_dir();
    let old_key = [7u8; KEY_LEN];
    let new_key = [9u8; KEY_LEN];
    let in_backups = dir.join("backups").join("data_backup_20000101_000001.db");
    let safety_copy = dir.join("data_pre_restore_20000101_000002.db");
    fs::create_dir_all(in_backups.parent().unwrap()).unwrap();
    write_encrypted_marker_db(&in_backups, &old_key);
    write_encrypted_marker_db(&safety_copy, &old_key);

    rekey_local_backups(&dir, &old_key, &new_key);

    for copy in [&in_backups, &safety_copy] {
        assert!(backup_opens_with(copy, &new_key).is_ok(), "{} should open with the new key", copy.display());
        assert!(backup_opens_with(copy, &old_key).is_err(), "{} should no longer open with the old key", copy.display());
        let conn = ppro_database::open_encrypted(copy, &new_key).unwrap();
        let value: String = conn.query_row("SELECT value FROM marker", [], |row| row.get(0)).unwrap();
        assert_eq!(value, "kept");
    }
    fs::remove_dir_all(&dir).unwrap();
}
