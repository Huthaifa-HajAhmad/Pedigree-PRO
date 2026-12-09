// The OS keychain entry that holds the database master secret. Code gets the entry's value as a
// parameter, so unit tests can pass a stand-in and never touch the real keychain.
use keyring::Entry;

/// The keychain service name the app stores its secret under.
const SERVICE: &str = "org.pedigreepro.app";
/// The keychain account name for the master secret.
const USERNAME: &str = "db_master_secret";

/// The master secret's keychain entry, as the code that uses it sees it.
pub(super) struct Keychain<'a> {
    /// The base64 secret the keychain holds now, if it holds one.
    pub(super) current: Option<String>,
    /// Saves a base64 secret to the keychain. Returns true when the keychain accepted it.
    pub(super) write: &'a dyn Fn(&str) -> bool,
}

/// Reads the base64 secret from the OS keychain. Returns None when the keychain has no secret
/// or cannot be read.
pub(super) fn read_os_keychain() -> Option<String> {
    Entry::new(SERVICE, USERNAME).ok()?.get_password().ok()
}

/// Saves a base64 secret to the OS keychain. Returns true when it was saved.
pub(super) fn write_os_keychain(secret_b64: &str) -> bool {
    Entry::new(SERVICE, USERNAME).is_ok_and(|entry| entry.set_password(secret_b64).is_ok())
}
