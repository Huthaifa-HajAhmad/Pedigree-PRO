// Pedigree PRO — Reading every profile's private key.
//
// A profile's key sits in the OS keychain, or in the database copy (see
// profile_key_store). Reading all keys must not fail because one of them is damaged,
// so this module returns the keys it could read and names the profiles it could not.

use crate::profile_key_store::{read_keychain_key, resolve_profile_key};
use rusqlite::Connection;

/// The profile keys this device could read, and the profiles whose key exists but
/// could not be read.
#[derive(Debug, Default, PartialEq)]
pub struct ReadProfileKeys {
    /// (profile id, private key) for every profile whose key was read.
    pub keys: Vec<(String, String)>,
    /// Profile ids whose key exists but could not be read.
    pub unreadable_profile_ids: Vec<String>,
}

/// Reads every profile's key from the keychain, or from the database copy. Profiles
/// with no key are skipped. One unreadable key does not block the others.
pub fn read_profile_keys(conn: &Connection) -> Result<ReadProfileKeys, String> {
    let reads = profile_ids(conn)?
        .into_iter()
        .map(|id| {
            let keychain = read_keychain_key(&id);
            (id, keychain)
        })
        .collect();
    collect_profile_keys(conn, reads)
}

/// Sorts each profile's keychain read into a readable key or an unreadable profile.
/// Returns an error only when no key could be read and at least one read failed.
pub fn collect_profile_keys(
    conn: &Connection,
    reads: Vec<(String, keyring::Result<String>)>,
) -> Result<ReadProfileKeys, String> {
    let mut found = ReadProfileKeys::default();
    let mut first_failure = None;
    for (profile_id, keychain) in reads {
        match resolve_profile_key(conn, &profile_id, keychain) {
            Ok(Some(key)) => found.keys.push((profile_id, key)),
            Ok(None) => {}
            Err(message) => {
                found.unreadable_profile_ids.push(profile_id);
                first_failure.get_or_insert(message);
            }
        }
    }
    match first_failure {
        Some(message) if found.keys.is_empty() => Err(message),
        _ => Ok(found),
    }
}

/// Every profile id on this device, most recently used first.
fn profile_ids(conn: &Connection) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare("SELECT id FROM local_profiles ORDER BY last_used_at DESC")
        .map_err(|e| e.to_string())?;
    let ids = stmt
        .query_map([], |row| row.get(0))
        .map_err(|e| e.to_string())?
        .filter_map(|r| r.ok())
        .collect();
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use crate::profile_key_store::store_fallback_key;
    use rusqlite::params;

    /// A migrated database with the given profile rows, so fallback keys can reference them.
    fn db_with_profiles(profile_ids: &[&str]) -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch("PRAGMA foreign_keys=ON;").unwrap();
        run_migrations(&conn).unwrap();
        for profile_id in profile_ids {
            conn.execute(
                "INSERT INTO local_profiles (id, display_name, public_key) VALUES (?1, 'Tester', ?2)",
                params![profile_id, format!("pub-{}", profile_id)],
            )
            .unwrap();
        }
        conn
    }

    fn keychain_unavailable() -> keyring::Error {
        keyring::Error::PlatformFailure(Box::new(std::io::Error::other("no secret service")))
    }

    #[test]
    fn one_unreadable_key_does_not_hide_the_readable_ones() {
        let conn = db_with_profiles(&["p1", "p2"]);

        let found = collect_profile_keys(
            &conn,
            vec![
                ("p1".to_string(), Ok("k1".to_string())),
                ("p2".to_string(), Err(keychain_unavailable())),
            ],
        )
        .unwrap();

        assert_eq!(found.keys, vec![("p1".to_string(), "k1".to_string())]);
        assert_eq!(found.unreadable_profile_ids, vec!["p2".to_string()]);
    }

    #[test]
    fn when_no_key_can_be_read_the_failure_is_an_error() {
        let conn = db_with_profiles(&["p1"]);

        let result = collect_profile_keys(&conn, vec![("p1".to_string(), Err(keychain_unavailable()))]);

        let message = result.expect_err("a failed read with no readable key must be an error");
        assert!(message.contains("OS keychain"), "unexpected message: {}", message);
    }

    #[test]
    fn profiles_without_a_key_are_skipped_rather_than_reported_unreadable() {
        let conn = db_with_profiles(&["p1"]);

        let found = collect_profile_keys(&conn, vec![("p1".to_string(), Err(keyring::Error::NoEntry))]).unwrap();

        assert!(found.keys.is_empty());
        assert!(found.unreadable_profile_ids.is_empty());
    }

    #[test]
    fn a_database_copy_counts_as_readable_even_when_the_keychain_fails() {
        let conn = db_with_profiles(&["p1"]);
        store_fallback_key(&conn, "p1", "db-copy").unwrap();

        let found = collect_profile_keys(&conn, vec![("p1".to_string(), Err(keychain_unavailable()))]).unwrap();

        assert_eq!(found.keys, vec![("p1".to_string(), "db-copy".to_string())]);
        assert!(found.unreadable_profile_ids.is_empty());
    }
}
