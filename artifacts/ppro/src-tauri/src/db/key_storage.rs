// Master secret storage: the OS keychain first, with the key file as a fallback.
// Also turns the master secret into the database key.
use super::device::get_or_create_device_id;
use super::keychain::Keychain;
use crate::key_file::{read_key_file, write_key_file};
use base64::Engine;
use pbkdf2::pbkdf2_hmac;
use sha2::Sha512;
use std::fs;
use std::path::Path;

/// PBKDF2 iteration count per ADR-003 §3.2.1.
const PBKDF2_ITERATIONS: u32 = 256_000;
/// Length of the database key in bytes.
pub(super) const KEY_LEN: usize = 32;
/// The key file that holds the master secret when the keychain is not used.
pub(crate) const KEY_FILE: &str = "data.key";
/// Holds the new master secret while a key rotation is in progress. It is removed once the new
/// secret is saved, and it is the only copy of that secret if the app stops part way through.
pub(crate) const PENDING_KEY_FILE: &str = "data.key.pending";
/// Shown on the recovery screen when a database exists but its key is gone from both stores.
const MISSING_KEY_MESSAGE: &str =
    "No encryption key was found for the existing database, so a new key was not created.";
/// Shown on the recovery screen when the key file exists but its text is not a valid key.
const DAMAGED_KEY_MESSAGE: &str = "The encryption key file is damaged, so a new key was not created.";

/// Reads the master secret without ever generating one.
///
/// Verification paths (validating a backup, deriving the key for a backup that is
/// about to be written) must not silently mint a new secret: that would both hide
/// the real problem and make an unreadable file look freshly provisioned.
fn read_master_secret(key_path: &Path) -> Result<Vec<u8>, String> {
    use keyring::Entry;

    if let Ok(entry) = Entry::new("org.pedigreepro.app", "db_master_secret") {
        if let Ok(secret_b64) = entry.get_password() {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim()) {
                return Ok(decoded);
            }
        }
    }
    if let Ok(Some(secret_b64)) = read_key_file(key_path) {
        if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim()) {
            return Ok(decoded);
        }
    }
    Err("No database encryption key is available on this device".to_string())
}

/// Derives the SQLCipher key for a database in `app_dir`, using the same salt
/// `init_db` derives.
pub(super) fn derive_device_key(app_dir: &Path) -> Result<[u8; KEY_LEN], String> {
    let master_secret = read_master_secret(&app_dir.join(KEY_FILE))?;
    let device_id = get_or_create_device_id(&app_dir.join("data.db"))?;
    Ok(derive_key(&master_secret, &device_id))
}

/// Derives the database key from a master secret and a device id (PBKDF2-HMAC-SHA512).
pub(super) fn derive_key(master_secret: &[u8], device_id: &str) -> [u8; KEY_LEN] {
    let mut key = [0u8; KEY_LEN];
    pbkdf2_hmac::<Sha512>(master_secret, device_id.as_bytes(), PBKDF2_ITERATIONS, &mut key);
    key
}

/// Makes 32 random bytes for a new master secret.
pub(super) fn random_secret() -> Vec<u8> {
    use rand::RngCore;
    let mut secret = vec![0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut secret);
    secret
}

/// Returns the master secret. A new one is created only when no database exists yet, so that
/// a database is never opened with a key it cannot use.
pub(super) fn get_or_create_master_secret(key_path: &Path, database_exists: bool) -> Result<Vec<u8>, String> {
    use keyring::Entry;

    let service = "org.pedigreepro.app";
    let username = "db_master_secret";

    // Protect a plain-text key file left by an older build, even when the keychain already
    // holds the key. Reading the file is what migrates it, so the result is not needed here.
    let _ = read_key_file(key_path);

    // 1. Try to read from OS keychain
    if let Ok(entry) = Entry::new(service, username) {
        if let Ok(secret_b64) = entry.get_password() {
            if let Ok(decoded) = base64::engine::general_purpose::STANDARD.decode(secret_b64.trim()) {
                return Ok(decoded);
            }
        }
    }

    // 2. Fall back: use the key file if it holds a secret
    match secret_from_key_file(key_path, database_exists)? {
        Some(secret) => {
            // Try to migrate to keyring for future launches
            if let Ok(entry) = Entry::new(service, username) {
                let _ = entry.set_password(&base64::engine::general_purpose::STANDARD.encode(&secret));
            }
            Ok(secret)
        }
        // 3. Nothing stored yet: make a new secret
        None => store_new_master_secret(key_path),
    }
}

/// Reads the secret from the key file, for when the keychain has none. Returns `Ok(None)` when
/// a new secret may be created. While a database exists, a missing or undecodable key file is an
/// error, and no new key may replace the one the database needs.
pub(super) fn secret_from_key_file(key_path: &Path, database_exists: bool) -> Result<Option<Vec<u8>>, String> {
    let Some(stored) = read_key_file(key_path)? else {
        return if database_exists {
            Err(MISSING_KEY_MESSAGE.to_string())
        } else {
            Ok(None)
        };
    };
    match base64::engine::general_purpose::STANDARD.decode(stored.trim()) {
        Ok(secret) => Ok(Some(secret)),
        Err(_) if database_exists => Err(DAMAGED_KEY_MESSAGE.to_string()),
        Err(_) => Ok(None),
    }
}

/// Makes a new master secret and stores it in the keychain. If the keychain refuses, it is
/// written to the key file instead.
fn store_new_master_secret(key_path: &Path) -> Result<Vec<u8>, String> {
    use keyring::Entry;

    let secret = random_secret();
    let secret_b64 = base64::engine::general_purpose::STANDARD.encode(&secret);

    // 4. Try to write to OS keychain
    let mut keychain_saved = false;
    if let Ok(entry) = Entry::new("org.pedigreepro.app", "db_master_secret") {
        if entry.set_password(&secret_b64).is_ok() {
            keychain_saved = true;
        }
    }

    // 5. Fallback: If OS keychain fails, write to the file-based storage
    if !keychain_saved {
        eprintln!("WARNING: Failed to write master secret to OS keychain. Falling back to file storage.");
        write_key_file(key_path, &secret_b64)?;
    }

    Ok(secret)
}

/// Secrets other than `primary` that might open the database, in the order to try them: the
/// secret of an interrupted key rotation first, then the keychain's secret and the key file's.
///
/// The keychain comes before the key file, so a stale keychain entry (for example after
/// restoring data onto a different machine) can shadow the secret that actually decrypts the
/// database. Startup tries these before it quarantines a readable file.
pub(super) fn alternate_master_secrets(
    primary: &[u8],
    keychain: &Keychain,
    key_path: &Path,
    pending_path: &Path,
) -> Vec<Vec<u8>> {
    let stored = [
        read_key_file(pending_path).ok().flatten(),
        keychain.current.clone(),
        read_key_file(key_path).ok().flatten(),
    ];
    let mut candidates: Vec<Vec<u8>> = Vec::new();
    for secret in stored.into_iter().flatten().filter_map(|text| {
        base64::engine::general_purpose::STANDARD.decode(text.trim()).ok()
    }) {
        if secret.as_slice() != primary && !candidates.contains(&secret) {
            candidates.push(secret);
        }
    }
    candidates
}

/// Saves the base64 secret to the keychain. If the keychain refuses, it is saved to the key file.
/// Once the keychain has it, a stale key file is removed.
pub(super) fn save_master_secret(
    secret_b64: &str,
    key_path: &Path,
    keychain: &Keychain,
) -> Result<(), String> {
    if (keychain.write)(secret_b64) {
        if key_path.exists() {
            let _ = fs::remove_file(key_path);
        }
        return Ok(());
    }
    eprintln!("WARNING: Falling back to file storage for master secret.");
    write_key_file(key_path, secret_b64)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::test_support::scratch_dir;
    use std::fs;

    #[test]
    fn a_missing_key_file_with_an_existing_database_is_an_error_and_writes_nothing() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);

        assert!(secret_from_key_file(&key_path, true).is_err());

        assert!(!key_path.exists(), "no key file may be created over an existing database");
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_corrupt_key_file_with_an_existing_database_is_an_error_and_keeps_its_text() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);
        fs::write(&key_path, "not base64!!").unwrap();

        assert!(secret_from_key_file(&key_path, true).is_err());

        assert_eq!(read_key_file(&key_path).unwrap().as_deref().map(str::trim), Some("not base64!!"));
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn a_readable_key_file_with_an_existing_database_gives_its_secret() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);
        fs::write(&key_path, "c2VjcmV0").unwrap();

        assert_eq!(secret_from_key_file(&key_path, true).unwrap(), Some(b"secret".to_vec()));
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn with_no_database_a_missing_key_file_leaves_room_for_a_new_key() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);

        assert_eq!(secret_from_key_file(&key_path, false).unwrap(), None);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn with_no_database_a_corrupt_key_file_leaves_room_for_a_new_key() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);
        fs::write(&key_path, "not base64!!").unwrap();

        assert_eq!(secret_from_key_file(&key_path, false).unwrap(), None);
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn the_pending_secret_is_tried_before_the_keychain_and_key_file_secrets() {
        let dir = scratch_dir();
        let key_path = dir.join(KEY_FILE);
        let pending_path = dir.join(PENDING_KEY_FILE);
        write_key_file(&pending_path, "cGVuZGluZw==").unwrap(); // "pending"
        fs::write(&key_path, "c2VjcmV0").unwrap(); // "secret"
        let no_write = |_: &str| false;
        let keychain = Keychain { current: Some("a2V5Y2hhaW4=".to_string()), write: &no_write }; // "keychain"

        let candidates = alternate_master_secrets(b"primary", &keychain, &key_path, &pending_path);

        assert_eq!(candidates, vec![b"pending".to_vec(), b"keychain".to_vec(), b"secret".to_vec()]);
        fs::remove_dir_all(&dir).unwrap();
    }
}
