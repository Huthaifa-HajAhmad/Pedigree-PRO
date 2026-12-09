// Pedigree PRO — Opening share links on desktop.
//
// A share link is either a relay link (the payload is stored on the relay and the
// link holds a short token) or an offline link (the payload is inside the link's
// fragment). Both use the same payload format, so both are decoded here. The
// browser build behaves the same way (commands/sharing/ in browser-backend), including its error
// wording.

use crate::import_native::{self, ImportOutcome};
use crate::profile_key_reads;
use crate::relay;
use crate::share_crypto::{
    decode_token_text, fragment_param, is_symmetric_payload, is_well_formed_payload, open_payload,
    TokenTextError,
};
use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::sync::Mutex;

/// Same wording as the browser build, so users see one message on both builds.
pub const WRONG_KEY_MESSAGE: &str = "Could not decrypt this share: the key is wrong or missing.";
pub const SHORT_CODE_NOT_FOUND_MESSAGE: &str = "Invalid share link: short code not found";
pub const SHORT_CODE_NOT_FOUND_VIEW_MESSAGE: &str = "Short code not found in this browser's database. This share link was generated on a different device or in a private/incognito session. Open it in the same browser where it was created, or ask the sender to use File → Export for cross-device transfer.";
pub const NOT_A_PEDIGREE_MESSAGE: &str = "The shared data could not be read as a pedigree.";
/// Shown when a link's data would expand past the size cap. Only the desktop build has this cap.
pub const SHARE_TOO_LARGE_MESSAGE: &str =
    "This share link is too large to open: its data expands to more than 10 MB.";
/// Shown on the share page when the relay no longer holds the share. Same text as the browser build.
pub const SHARE_EXPIRED_VIEW_MESSAGE: &str =
    "This share link has expired or was not found. Ask the sender for a new link.";
/// Shown on the share page when the relay says the share was already opened. Same text as the browser build.
pub const SHARE_CONSUMED_VIEW_MESSAGE: &str =
    "This share link has already been opened and can't be used again. Ask the sender for a new link.";

/// What the share page shows for a link. Mirrors SharedPedigreeView in the browser build.
#[derive(Debug, Serialize)]
pub struct SharedPedigreeView {
    pub title: String,
    pub canvas_data: Option<String>,
    pub notes: Option<String>,
    pub updated_at: String,
    pub encrypted: bool,
    #[serde(rename = "decryptError", skip_serializing_if = "Option::is_none")]
    pub decrypt_error: Option<String>,
}

/// Finds the token a link points to. A short code is looked up on this device
/// first. If it is unknown, the `token` in the fragment is used.
pub fn resolve_token(
    conn: &Connection,
    share_token: &str,
    fragment: Option<&str>,
) -> Result<Option<String>, String> {
    if !is_short_code(share_token) {
        return Ok(Some(share_token.to_string()));
    }
    let stored: Option<String> = conn
        .query_row(
            "SELECT token FROM share_links WHERE short_code = ?1 LIMIT 1",
            params![share_token],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?;
    Ok(stored.or_else(|| fragment_param(fragment, "token")))
}

/// Short codes are exactly 8 letters and digits.
fn is_short_code(token: &str) -> bool {
    token.len() == 8 && token.chars().all(|c| c.is_ascii_alphanumeric())
}

/// Relay tokens are 9 to 40 letters and digits. The browser uses the same rule.
fn looks_like_relay_token(token: &str) -> bool {
    (9..=40).contains(&token.len()) && token.chars().all(|c| c.is_ascii_alphanumeric())
}

/// Opens a link's payload. Profile keys are read only for a recipient link, as the
/// browser build does, so a broken key store does not block links that carry their key.
fn open_link_payload(db: &Mutex<Connection>, raw: &str, key: Option<&str>) -> Result<String, String> {
    // Broken text is reported as damaged, so a missing or wrong key is never blamed for it.
    if !is_well_formed_payload(raw) {
        return Err(relay::SHARE_DAMAGED_REASON.to_string());
    }
    if is_symmetric_payload(raw) {
        return open_payload(raw, key, &[]).ok_or_else(|| WRONG_KEY_MESSAGE.to_string());
    }
    let conn = db.lock().map_err(|e| e.to_string())?;
    let keys = profile_key_reads::read_profile_keys(&conn).map_err(|e| {
        format!("Could not read your profile keys to open this share: {}", e)
    })?;
    let private_keys: Vec<String> = keys.keys.into_iter().map(|(_, key)| key).collect();
    open_payload(raw, None, &private_keys)
        .ok_or_else(|| wrong_key_message(&conn, &keys.unreadable_profile_ids))
}

/// The "wrong key" message. When some profile keys could not be read, it names those
/// profiles, since one of them may hold the key for this share.
fn wrong_key_message(conn: &Connection, unreadable_ids: &[String]) -> String {
    if unreadable_ids.is_empty() {
        return WRONG_KEY_MESSAGE.to_string();
    }
    let names: Vec<String> = unreadable_ids
        .iter()
        .map(|id| {
            conn.query_row(
                "SELECT display_name FROM local_profiles WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .unwrap_or_else(|_| id.clone())
        })
        .collect();
    format!(
        "{} Could not read the private key of {}. This share may be for that profile.",
        WRONG_KEY_MESSAGE,
        names.join(", ")
    )
}

/// Reads a decrypted export as a view. Returns None when it is not a pedigree export.
fn pedigree_view(decrypted: &str) -> Option<SharedPedigreeView> {
    let data: serde_json::Value = serde_json::from_str(decrypted).ok()?;
    if data["format_version"] != "1.0" || data["export_type"] != "pedigree" {
        return None;
    }
    let pedigree = data.get("pedigree").filter(|p| !p.is_null())?;
    Some(SharedPedigreeView {
        title: pedigree["title"].as_str().unwrap_or_default().to_string(),
        canvas_data: pedigree
            .get("canvas_data")
            .filter(|c| !c.is_null())
            .map(|c| c.to_string()),
        notes: pedigree["notes"].as_str().map(str::to_string),
        updated_at: data["provenance"]["exported_at"]
            .as_str()
            .map(str::to_string)
            .unwrap_or_else(now_iso),
        encrypted: false,
        decrypt_error: None,
    })
}

fn error_view(message: &str, encrypted: bool) -> SharedPedigreeView {
    SharedPedigreeView {
        title: String::new(),
        canvas_data: None,
        notes: None,
        updated_at: now_iso(),
        encrypted,
        decrypt_error: Some(message.to_string()),
    }
}

fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

/// Imports the pedigree a share link carries. Returns the same outcome as
/// `import_pedigree_ppro`, including whether it was already in the library.
pub async fn import_shared_link(
    db: &Mutex<Connection>,
    share_token: &str,
    importer_key: Option<&str>,
    fragment: Option<&str>,
) -> Result<ImportOutcome, String> {
    let token = resolve_stored_token(db, share_token, fragment)?
        .ok_or_else(|| SHORT_CODE_NOT_FOUND_MESSAGE.to_string())?;
    let raw = match payload_text(&token).await {
        Ok(raw) => raw,
        Err(PayloadError::Expired) => return Err(relay::SHARE_EXPIRED_REASON.to_string()),
        Err(PayloadError::Consumed) => return Err(relay::SHARE_CONSUMED_REASON.to_string()),
        Err(PayloadError::Unreachable) => return Err(relay::RELAY_UNREACHABLE_REASON.to_string()),
        Err(PayloadError::Damaged) => return Err(relay::SHARE_DAMAGED_REASON.to_string()),
        Err(PayloadError::TooLarge) => return Err(SHARE_TOO_LARGE_MESSAGE.to_string()),
    };
    let json = open_link_payload(db, &raw, fragment_param(fragment, "key").as_deref())?;
    import_native::import_pedigree_ppro(db, &json, importer_key)
}

/// Reads a share link for the share page without importing it.
pub async fn decode_shared_view(
    db: &Mutex<Connection>,
    share_token: &str,
    fragment: Option<&str>,
) -> Result<SharedPedigreeView, String> {
    let Some(token) = resolve_stored_token(db, share_token, fragment)? else {
        return Ok(error_view(SHORT_CODE_NOT_FOUND_VIEW_MESSAGE, false));
    };
    let raw = match payload_text(&token).await {
        Ok(raw) => raw,
        Err(PayloadError::Expired) => return Ok(error_view(SHARE_EXPIRED_VIEW_MESSAGE, false)),
        Err(PayloadError::Consumed) => return Ok(error_view(SHARE_CONSUMED_VIEW_MESSAGE, false)),
        Err(PayloadError::Unreachable) => return Ok(error_view(relay::RELAY_UNREACHABLE_REASON, false)),
        Err(PayloadError::Damaged) => return Ok(error_view(relay::SHARE_DAMAGED_REASON, false)),
        Err(PayloadError::TooLarge) => return Ok(error_view(SHARE_TOO_LARGE_MESSAGE, false)),
    };
    Ok(match open_link_payload(db, &raw, fragment_param(fragment, "key").as_deref()) {
        Ok(json) => pedigree_view(&json).unwrap_or_else(|| error_view(NOT_A_PEDIGREE_MESSAGE, true)),
        // A damaged link cannot be fixed with a key, so it is not shown as an encrypted share.
        Err(message) => error_view(&message, message != relay::SHARE_DAMAGED_REASON),
    })
}

fn resolve_stored_token(
    db: &Mutex<Connection>,
    share_token: &str,
    fragment: Option<&str>,
) -> Result<Option<String>, String> {
    let conn = db.lock().map_err(|e| e.to_string())?;
    resolve_token(&conn, share_token, fragment)
}

/// Why a link's payload could not be read.
enum PayloadError {
    /// The relay no longer holds the share.
    Expired,
    /// The relay says the share was already opened.
    Consumed,
    /// The relay could not be reached, or it answered with a server error.
    Unreachable,
    /// The relay's reply or the link's own bytes cannot be read.
    Damaged,
    /// The link's data expands past the size cap.
    TooLarge,
}

impl From<TokenTextError> for PayloadError {
    fn from(error: TokenTextError) -> Self {
        match error {
            TokenTextError::Damaged => PayloadError::Damaged,
            TokenTextError::TooLarge => PayloadError::TooLarge,
        }
    }
}

/// The payload text for a token. A relay token is fetched from the relay first.
/// When the relay does not hold it, the token's own bytes are decoded, as the
/// browser build does. A relay "expired or not found" reply is reported as such.
async fn payload_text(token: &str) -> Result<String, PayloadError> {
    if looks_like_relay_token(token) {
        match relay::fetch_shared_payload(token).await {
            Ok((ciphertext, _encrypted_key)) => {
                return decode_token_text(&ciphertext).map_err(PayloadError::from);
            }
            Err(reason) if reason == relay::SHARE_EXPIRED_REASON => return Err(PayloadError::Expired),
            Err(reason) if reason == relay::SHARE_CONSUMED_REASON => return Err(PayloadError::Consumed),
            Err(reason) if reason == relay::RELAY_UNREACHABLE_REASON => return Err(PayloadError::Unreachable),
            Err(reason) if reason == relay::SHARE_DAMAGED_REASON => return Err(PayloadError::Damaged),
            Err(_) => {}
        }
    }
    decode_token_text(token).map_err(PayloadError::from)
}

#[cfg(test)]
mod tests;
