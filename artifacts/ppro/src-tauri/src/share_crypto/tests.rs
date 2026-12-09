// Tests for share link payloads: base64 and gzip tokens, symmetric and sealed envelopes, and the fragment parser.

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
    assert_eq!(decode_token_text(&token), Ok(r#"{"v":"symmetric-gcm"}"#.to_string()));
}

#[test]
fn decodes_a_gzip_token_to_its_text() {
    let token = gzip_token(b"pedigree payload");
    assert_eq!(decode_token_text(&token), Ok("pedigree payload".to_string()));
}

#[test]
fn a_token_that_is_not_base64_is_damaged() {
    assert_eq!(decode_token_text("not base64!"), Err(TokenTextError::Damaged));
}

fn gzip_token(data: &[u8]) -> String {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(data).unwrap();
    URL_SAFE_NO_PAD.encode(encoder.finish().unwrap())
}

#[test]
fn a_gzip_token_that_inflates_to_the_cap_still_decodes() {
    let token = gzip_token(&vec![0u8; MAX_INFLATED_BYTES as usize]);
    assert_eq!(decode_token_text(&token).map(|text| text.len()), Ok(MAX_INFLATED_BYTES as usize));
}

#[test]
fn a_gzip_token_that_inflates_past_the_cap_is_refused_as_too_large() {
    let token = gzip_token(&vec![0u8; MAX_INFLATED_BYTES as usize + 1]);
    assert_eq!(decode_token_text(&token), Err(TokenTextError::TooLarge));
}

#[test]
fn a_damaged_gzip_token_is_damaged_not_too_large() {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(b"pedigree payload").unwrap();
    let mut gzipped = encoder.finish().unwrap();
    gzipped.truncate(gzipped.len() / 2);
    let token = URL_SAFE_NO_PAD.encode(gzipped);
    assert_eq!(decode_token_text(&token), Err(TokenTextError::Damaged));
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
