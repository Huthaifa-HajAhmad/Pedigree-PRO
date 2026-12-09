// Pedigree PRO — Offline share link decoding.
//
// Reads the payload carried by a share link, using the same format as the
// browser build (lib/browser-backend/src/commands/sharing/), so one
// link opens in both builds.
//
// Payload format:
//   1. The payload text is base64url-encoded. It may be gzip-compressed first.
//   2. Symmetric links hold {"v":"symmetric-gcm","nonce","ciphertext"}. The key
//      is in the URL fragment (`key=...`). Cipher: AES-256-GCM, with a 24-byte
//      nonce of which the first 12 bytes are used.
//   3. Recipient links hold a sealed box: base64 text of the JSON
//      {"v":2,"ephemeral_pk","nonce","ciphertext"}. The key is the recipient's
//      Ed25519 private key. The shared secret comes from X25519, and the cipher
//      key comes from HKDF-SHA256 (salt = ephemeral key, info
//      "PedigreePro-SealBox-v2"). Cipher: AES-256-GCM.

use aes_gcm::aead::{Aead, KeyInit};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::{engine::general_purpose::STANDARD_NO_PAD, Engine};
use curve25519_dalek::montgomery::MontgomeryPoint;
use flate2::read::GzDecoder;
use hkdf::Hkdf;
use serde::Deserialize;
use sha2::{Digest, Sha256, Sha512};
use std::io::Read;

const GZIP_MAGIC: [u8; 2] = [0x1f, 0x8b];
const SEAL_BOX_INFO: &[u8] = b"PedigreePro-SealBox-v2";

#[derive(Deserialize)]
struct SymmetricEnvelope {
    v: String,
    nonce: String,
    ciphertext: String,
}

#[derive(Deserialize)]
struct SealedEnvelope {
    v: u64,
    ephemeral_pk: String,
    nonce: String,
    ciphertext: String,
}

/// Reads the payload text from a link token. Accepts gzip or plain payloads.
/// Returns None when the token is neither valid base64 nor valid gzip.
pub fn decode_token_text(token: &str) -> Option<String> {
    let bytes = decode_base64(token)?;
    let payload = if bytes.starts_with(&GZIP_MAGIC) {
        let mut inflated = Vec::new();
        GzDecoder::new(bytes.as_slice()).read_to_end(&mut inflated).ok()?;
        inflated
    } else {
        bytes
    };
    Some(String::from_utf8_lossy(&payload).into_owned())
}

/// Opens a payload with the link's key, or with one of the profile private keys
/// for a recipient link. Returns None when nothing opens it.
pub fn open_payload(raw: &str, key_b64url: Option<&str>, private_keys: &[String]) -> Option<String> {
    if let Some(envelope) = symmetric_envelope(raw) {
        return open_symmetric(&envelope, key_b64url?);
    }
    private_keys.iter().find_map(|key| open_sealed_box(raw, key))
}

/// True when the text has the shape of a symmetric or sealed payload: it parses, has every
/// field, and each binary field is valid base64. No key is used, so a damaged link can be
/// told apart from a link whose key is wrong.
pub fn is_well_formed_payload(raw: &str) -> bool {
    match symmetric_envelope(raw) {
        Some(envelope) => {
            decode_base64(&envelope.nonce).is_some_and(|nonce| nonce.len() >= 12)
                && decode_base64(&envelope.ciphertext).is_some()
        }
        None => sealed_envelope(raw).is_some(),
    }
}

/// True when the payload is a symmetric envelope, which opens with the link's own key.
/// Recipient (sealed box) payloads need a profile's private key instead.
pub fn is_symmetric_payload(raw: &str) -> bool {
    symmetric_envelope(raw).is_some()
}

/// Reads one parameter from a link fragment such as `token=...&key=...`.
/// An empty value counts as missing.
pub fn fragment_param(fragment: Option<&str>, name: &str) -> Option<String> {
    fragment?.split('&').find_map(|pair| {
        let (key, value) = pair.split_once('=')?;
        (key == name && !value.is_empty()).then(|| value.to_string())
    })
}

/// Decodes base64url or standard base64, with or without padding. The browser
/// build accepts both, so this does too.
fn decode_base64(text: &str) -> Option<Vec<u8>> {
    let standard: String = text
        .trim_end_matches('=')
        .chars()
        .map(|c| match c {
            '-' => '+',
            '_' => '/',
            other => other,
        })
        .collect();
    STANDARD_NO_PAD.decode(standard).ok()
}

fn symmetric_envelope(raw: &str) -> Option<SymmetricEnvelope> {
    let envelope: SymmetricEnvelope = serde_json::from_str(raw).ok()?;
    (envelope.v == "symmetric-gcm").then_some(envelope)
}

fn open_symmetric(envelope: &SymmetricEnvelope, key_b64url: &str) -> Option<String> {
    let key = decode_base64(key_b64url)?;
    aes_gcm_open(&key, &envelope.nonce, &envelope.ciphertext)
}

/// Opens a sealed box with one Ed25519 private key. Any failure returns None,
/// which the caller reports as a wrong key.
fn open_sealed_box(raw: &str, private_key_b64url: &str) -> Option<String> {
    let envelope = sealed_envelope(raw)?;
    let ephemeral_pk: [u8; 32] = decode_base64(&envelope.ephemeral_pk)?.try_into().ok()?;
    let seed: [u8; 32] = decode_base64(private_key_b64url)?.try_into().ok()?;

    // Same steps as sodiumOpenSealedBox in lib/crypto/src/index.ts.
    let scalar = x25519_scalar(&seed);
    let shared_secret = MontgomeryPoint(ephemeral_pk).mul_clamped(scalar).to_bytes();
    let aes_key = seal_box_key(&ephemeral_pk, &shared_secret);
    aes_gcm_open(&aes_key, &envelope.nonce, &envelope.ciphertext)
}

/// Reads a sealed box: base64 text of the JSON envelope. Returns None unless the envelope
/// is version 2 and every binary field is valid base64.
fn sealed_envelope(raw: &str) -> Option<SealedEnvelope> {
    let envelope: SealedEnvelope = serde_json::from_slice(&decode_base64(raw)?).ok()?;
    let fields_ok = envelope.v == 2
        && [&envelope.ephemeral_pk, &envelope.nonce, &envelope.ciphertext]
            .iter()
            .all(|field| decode_base64(field).is_some());
    fields_ok.then_some(envelope)
}

/// The X25519 scalar for an Ed25519 seed: the first half of its SHA-512 digest.
/// `mul_clamped` applies the clamping bits.
fn x25519_scalar(seed: &[u8; 32]) -> [u8; 32] {
    let digest = Sha512::digest(seed);
    let mut scalar = [0u8; 32];
    scalar.copy_from_slice(&digest[..32]);
    scalar
}

/// HKDF-SHA256 with the ephemeral key as salt and the fixed info string.
fn seal_box_key(ephemeral_pk: &[u8; 32], shared_secret: &[u8; 32]) -> [u8; 32] {
    let hkdf = Hkdf::<Sha256>::new(Some(ephemeral_pk), shared_secret);
    let mut key = [0u8; 32];
    hkdf.expand(SEAL_BOX_INFO, &mut key)
        .expect("32 bytes is a valid HKDF-SHA256 output length");
    key
}

/// AES-256-GCM decryption. The nonce is 24 bytes, of which the first 12 are used.
fn aes_gcm_open(key: &[u8], nonce_b64url: &str, ciphertext_b64url: &str) -> Option<String> {
    let nonce = decode_base64(nonce_b64url)?;
    let ciphertext = decode_base64(ciphertext_b64url)?;
    let cipher = Aes256Gcm::new_from_slice(key).ok()?;
    let plaintext = cipher
        .decrypt(Nonce::from_slice(nonce.get(..12)?), ciphertext.as_slice())
        .ok()?;
    Some(String::from_utf8_lossy(&plaintext).into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    use aes_gcm::aead::{Aead, KeyInit};
    use aes_gcm::{Aes256Gcm, Nonce};
    use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
    use flate2::{write::GzEncoder, Compression};
    use std::io::Write;

    const KEY: [u8; 32] = [7u8; 32];

    /// Encrypts like the browser's encryptAesGcm: returns (nonce, ciphertext) in base64url.
    fn encrypt_symmetric(text: &str, key: &[u8; 32]) -> (String, String) {
        let nonce = [9u8; 24];
        let cipher = Aes256Gcm::new_from_slice(key).unwrap();
        let ciphertext = cipher
            .encrypt(Nonce::from_slice(&nonce[..12]), text.as_bytes())
            .unwrap();
        (URL_SAFE_NO_PAD.encode(nonce), URL_SAFE_NO_PAD.encode(ciphertext))
    }

    fn symmetric_payload(text: &str, key: &[u8; 32]) -> String {
        let (nonce, ciphertext) = encrypt_symmetric(text, key);
        format!(r#"{{"v":"symmetric-gcm","nonce":"{nonce}","ciphertext":"{ciphertext}"}}"#)
    }

    #[test]
    fn decodes_a_plain_token_to_its_text() {
        let token = URL_SAFE_NO_PAD.encode(br#"{"v":"symmetric-gcm"}"#);
        assert_eq!(decode_token_text(&token).as_deref(), Some(r#"{"v":"symmetric-gcm"}"#));
    }

    #[test]
    fn decodes_a_gzip_token_to_its_text() {
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(b"pedigree payload").unwrap();
        let token = URL_SAFE_NO_PAD.encode(encoder.finish().unwrap());
        assert_eq!(decode_token_text(&token).as_deref(), Some("pedigree payload"));
    }

    #[test]
    fn a_token_that_is_not_base64_does_not_decode() {
        assert_eq!(decode_token_text("not base64!"), None);
    }

    #[test]
    fn opens_a_symmetric_payload_with_its_key() {
        let raw = symmetric_payload("hello pedigree", &KEY);
        let key = URL_SAFE_NO_PAD.encode(KEY);
        assert_eq!(open_payload(&raw, Some(&key), &[]).as_deref(), Some("hello pedigree"));
    }

    #[test]
    fn a_symmetric_payload_without_a_key_does_not_open() {
        let raw = symmetric_payload("hello pedigree", &KEY);
        assert_eq!(open_payload(&raw, None, &[]), None);
    }

    #[test]
    fn a_symmetric_payload_with_another_key_does_not_open() {
        let raw = symmetric_payload("hello pedigree", &KEY);
        let other = URL_SAFE_NO_PAD.encode([8u8; 32]);
        assert_eq!(open_payload(&raw, Some(&other), &[]), None);
    }

    #[test]
    fn a_symmetric_payload_with_all_fields_is_well_formed() {
        assert!(is_well_formed_payload(&symmetric_payload("hello pedigree", &KEY)));
    }

    #[test]
    fn a_symmetric_payload_cut_short_is_not_well_formed() {
        assert!(!is_well_formed_payload(r#"{"v":"symmetric-gcm","nonce":"#));
    }

    #[test]
    fn a_symmetric_payload_with_a_broken_nonce_is_not_well_formed() {
        assert!(!is_well_formed_payload(
            r#"{"v":"symmetric-gcm","nonce":"***","ciphertext":"AAAA"}"#
        ));
    }

    #[test]
    fn a_sealed_payload_missing_its_fields_is_not_well_formed() {
        let raw = base64::engine::general_purpose::STANDARD.encode(br#"{"v":2}"#);
        assert!(!is_well_formed_payload(&raw));
    }

    #[test]
    fn a_plain_json_payload_is_not_treated_as_an_encrypted_one() {
        assert_eq!(open_payload(r#"{"nodes":[]}"#, None, &[]), None);
    }

    #[test]
    fn fragment_param_reads_named_values() {
        let fragment = Some("token=abc123&key=xyz");
        assert_eq!(fragment_param(fragment, "token").as_deref(), Some("abc123"));
        assert_eq!(fragment_param(fragment, "key").as_deref(), Some("xyz"));
        assert_eq!(fragment_param(fragment, "missing"), None);
        assert_eq!(fragment_param(None, "key"), None);
    }

    #[test]
    fn fragment_param_treats_an_empty_value_as_missing() {
        assert_eq!(fragment_param(Some("key=&token=a"), "key"), None);
    }
}
