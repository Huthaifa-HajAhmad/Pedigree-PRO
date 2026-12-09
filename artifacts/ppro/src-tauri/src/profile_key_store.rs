// Pedigree PRO — Profile private key storage.
//
// A profile's private key is kept in the OS keychain. When the keychain cannot
// store or read it (for example, Linux without a Secret Service), the key is
// kept in the `profile_key_fallback` table instead. That table is inside the
// encrypted database, so the key is encrypted at rest like the rest of the data.

use rusqlite::{params, Connection, OptionalExtension};

/// Keychain service name under which every profile key is stored.
pub const PROFILE_KEY_SERVICE: &str = "org.pedigreepro.app.profiles";

/// Reads a profile's key from the OS keychain.
pub fn read_keychain_key(profile_id: &str) -> keyring::Result<String> {
    keyring::Entry::new(PROFILE_KEY_SERVICE, &format!("profile_{}", profile_id))?.get_password()
}

/// Writes a profile's key to the OS keychain.
pub fn write_keychain_key(profile_id: &str, private_key: &str) -> keyring::Result<()> {
    keyring::Entry::new(PROFILE_KEY_SERVICE, &format!("profile_{}", profile_id))?.set_password(private_key)
}

/// Keeps a new profile's key. The keychain write has already been tried: when it
/// failed, the key goes into the encrypted database instead.
pub fn keep_new_key(
    conn: &Connection,
    profile_id: &str,
    private_key: &str,
    keychain_write: keyring::Result<()>,
) -> Result<(), String> {
    match keychain_write {
        Ok(()) => Ok(()),
        Err(_) => store_fallback_key(conn, profile_id, private_key),
    }
}

/// Chooses a profile's key. The keychain is used first. The database copy is used
/// when the keychain has no entry or cannot be read. A keychain failure with no
/// database copy is an error, so callers never mistake it for "no key".
pub fn resolve_profile_key(
    conn: &Connection,
    profile_id: &str,
    keychain: keyring::Result<String>,
) -> Result<Option<String>, String> {
    match keychain {
        Ok(key) => Ok(Some(key)),
        Err(keychain_error) => match fallback_key(conn, profile_id)? {
            Some(key) => Ok(Some(key)),
            None => match keychain_error {
                keyring::Error::NoEntry => Ok(None),
                other => Err(format!(
                    "Failed to retrieve profile private key from OS keychain: {}",
                    other
                )),
            },
        },
    }
}

/// Stores a profile's key in the database fallback table.
pub fn store_fallback_key(conn: &Connection, profile_id: &str, private_key: &str) -> Result<(), String> {
    conn.execute(
        "INSERT INTO profile_key_fallback (profile_id, private_key) VALUES (?1, ?2)",
        params![profile_id, private_key],
    )
    .map_err(|e| format!("Failed to store profile private key in the database: {}", e))?;
    Ok(())
}

/// Reads a profile's key from the database fallback table, if it has one.
pub fn fallback_key(conn: &Connection, profile_id: &str) -> Result<Option<String>, String> {
    conn.query_row(
        "SELECT private_key FROM profile_key_fallback WHERE profile_id = ?1",
        params![profile_id],
        |row| row.get(0),
    )
    .optional()
    .map_err(|e| format!("Failed to read profile private key from the database: {}", e))
}

/// Removes a profile's key from the database fallback table.
pub fn delete_fallback_key(conn: &Connection, profile_id: &str) -> Result<(), String> {
    conn.execute(
        "DELETE FROM profile_key_fallback WHERE profile_id = ?1",
        params![profile_id],
    )
    .map_err(|e| format!("Failed to delete profile private key from the database: {}", e))?;
    Ok(())
}

/// Reports whether any profile's key is kept in the database fallback table.
pub fn any_fallback_key(conn: &Connection) -> Result<bool, String> {
    conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM profile_key_fallback)",
        [],
        |row| row.get(0),
    )
    .map_err(|e| format!("Failed to check profile key storage: {}", e))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;

    /// A migrated database with one profile row, so fallback keys can reference it.
    fn db_with_profile(profile_id: &str) -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
        run_migrations(&conn).unwrap();
        conn.execute(
            "INSERT INTO local_profiles (id, display_name, public_key) VALUES (?1, 'Tester', ?2)",
            params![profile_id, format!("pub-{}", profile_id)],
        )
        .unwrap();
        conn
    }

    fn keychain_unavailable() -> keyring::Error {
        keyring::Error::PlatformFailure(Box::new(std::io::Error::other("no secret service")))
    }

    #[test]
    fn keychain_key_wins_over_a_database_copy() {
        let conn = db_with_profile("p1");
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        let key = resolve_profile_key(&conn, "p1", Ok("keychain-key".to_string())).unwrap();

        assert_eq!(key.as_deref(), Some("keychain-key"));
    }

    #[test]
    fn no_entry_and_no_database_copy_means_no_key() {
        let conn = db_with_profile("p1");

        let key = resolve_profile_key(&conn, "p1", Err(keyring::Error::NoEntry)).unwrap();

        assert_eq!(key, None);
    }

    #[test]
    fn no_entry_falls_back_to_the_database_copy() {
        let conn = db_with_profile("p1");
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        let key = resolve_profile_key(&conn, "p1", Err(keyring::Error::NoEntry)).unwrap();

        assert_eq!(key.as_deref(), Some("db-copy"));
    }

    #[test]
    fn unavailable_keychain_falls_back_to_the_database_copy() {
        let conn = db_with_profile("p1");
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        let key = resolve_profile_key(&conn, "p1", Err(keychain_unavailable())).unwrap();

        assert_eq!(key.as_deref(), Some("db-copy"));
    }

    #[test]
    fn unavailable_keychain_with_no_database_copy_is_a_read_failure() {
        let conn = db_with_profile("p1");

        let result = resolve_profile_key(&conn, "p1", Err(keychain_unavailable()));

        let message = result.expect_err("a failed read must not look like 'no key'");
        assert!(message.contains("OS keychain"), "unexpected message: {}", message);
    }

    #[test]
    fn a_failed_keychain_write_keeps_the_key_in_the_database() {
        let conn = db_with_profile("p1");

        keep_new_key(&conn, "p1", "new-key", Err(keychain_unavailable())).unwrap();

        assert_eq!(fallback_key(&conn, "p1").unwrap().as_deref(), Some("new-key"));
        assert!(any_fallback_key(&conn).unwrap());
    }

    #[test]
    fn a_successful_keychain_write_leaves_the_database_alone() {
        let conn = db_with_profile("p1");

        keep_new_key(&conn, "p1", "new-key", Ok(())).unwrap();

        assert_eq!(fallback_key(&conn, "p1").unwrap(), None);
        assert!(!any_fallback_key(&conn).unwrap());
    }

    #[test]
    fn deleting_removes_the_database_copy() {
        let conn = db_with_profile("p1");
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        delete_fallback_key(&conn, "p1").unwrap();

        assert_eq!(fallback_key(&conn, "p1").unwrap(), None);
        assert!(!any_fallback_key(&conn).unwrap());
    }

    #[test]
    fn deleting_a_profile_removes_its_database_copy() {
        let conn = db_with_profile("p1");
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        conn.execute("DELETE FROM local_profiles WHERE id = 'p1'", []).unwrap();

        assert!(!any_fallback_key(&conn).unwrap());
    }
}
