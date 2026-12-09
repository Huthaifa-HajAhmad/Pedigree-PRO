// Pedigree PRO — Signing canvas hashes with a profile's private key.
//
// The private key stays in Rust. The editor asks for a signature over a canvas hash
// and gets back the signature and the signing public key, never the key itself.

use crate::profile_key_store;
use crate::signatures;
use crate::AppState;
use rusqlite::Connection;
use serde::Serialize;
use tauri::State;

/// The public key that signed a canvas hash, and the signature (both base64url).
#[derive(Debug, Serialize, PartialEq)]
pub struct CanvasSignature {
    pub public_key: String,
    pub signature: String,
}

/// Signs a canvas hash with a profile's key. `None` means the profile has no key.
/// An error means a key should exist but could not be read, so the caller must not
/// save an unsigned canvas as if it were signed.
#[tauri::command(rename_all = "snake_case")]
pub fn sign_canvas_hash(
    state: State<AppState>,
    profile_id: String,
    canvas_hash: String,
) -> Result<Option<CanvasSignature>, String> {
    let keychain = profile_key_store::read_keychain_key(&profile_id);
    let db = state.lock_db()?;
    sign_profile_canvas(&db, &profile_id, keychain, &canvas_hash)
}

/// Checks the hash, finds the profile's key and signs. Split out from the command so
/// it can be tested without a running app.
fn sign_profile_canvas(
    conn: &Connection,
    profile_id: &str,
    keychain: keyring::Result<String>,
    canvas_hash: &str,
) -> Result<Option<CanvasSignature>, String> {
    if !is_canvas_hash(canvas_hash) {
        return Err("canvas_hash must be a 64-character lowercase hex SHA-256 digest".to_string());
    }
    let Some(private_key) = profile_key_store::resolve_profile_key(conn, profile_id, keychain)? else {
        return Ok(None);
    };
    let (public_key, signature) = signatures::sign(canvas_hash.as_bytes(), &private_key)?;
    Ok(Some(CanvasSignature { public_key, signature }))
}

/// A canvas hash is the lowercase hex SHA-256 that `hash_sha256` and `computeHash` produce.
fn is_canvas_hash(value: &str) -> bool {
    value.len() == 64 && value.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use crate::profile_key_store::store_fallback_key;
    use rusqlite::params;

    const HASH: &str = "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b";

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
    fn signs_with_the_profile_key_and_reports_the_matching_public_key() {
        let conn = db_with_profile("p1");
        let (public_key, private_key) = signatures::generate_keypair();
        store_fallback_key(&conn, "p1", &private_key).unwrap();

        let signed = sign_profile_canvas(&conn, "p1", Err(keychain_unavailable()), HASH)
            .unwrap()
            .expect("a profile with a key gets a signature");

        assert_eq!(signed.public_key, public_key);
        assert!(signatures::verify(HASH.as_bytes(), &signed.signature, &public_key).unwrap());
    }

    #[test]
    fn a_profile_with_no_key_gets_no_signature_rather_than_an_error() {
        let conn = db_with_profile("p1");

        let signed = sign_profile_canvas(&conn, "p1", Err(keyring::Error::NoEntry), HASH).unwrap();

        assert_eq!(signed, None);
    }

    #[test]
    fn an_unreadable_key_is_an_error_so_an_unsigned_canvas_is_never_saved_as_signed() {
        let conn = db_with_profile("p1");

        let result = sign_profile_canvas(&conn, "p1", Err(keychain_unavailable()), HASH);

        assert!(result.is_err());
    }

    #[test]
    fn only_a_canvas_hash_can_be_signed() {
        let conn = db_with_profile("p1");
        let (_, private_key) = signatures::generate_keypair();
        store_fallback_key(&conn, "p1", &private_key).unwrap();

        for not_a_hash in ["", "hello", &HASH.to_uppercase(), &HASH[..63]] {
            let result = sign_profile_canvas(&conn, "p1", Err(keychain_unavailable()), not_a_hash);
            assert!(result.is_err(), "{:?} must be refused", not_a_hash);
        }
    }
}
