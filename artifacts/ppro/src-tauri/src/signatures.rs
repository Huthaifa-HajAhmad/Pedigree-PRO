// Pedigree PRO — Cryptographic Primitives
//
// Provides Ed25519 signing/verification and SHA-256 content hashing
// for cryptographic provenance (ADR-001) and content integrity (ADR-002).

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};
use sha2::{Digest, Sha256};

/// Generates a new Ed25519 keypair.
/// Returns (base64url_public_key, base64url_private_key).
pub fn generate_keypair() -> (String, String) {
    let mut csprng = rand::rngs::OsRng;
    let signing_key = SigningKey::generate(&mut csprng);
    let verifying_key = signing_key.verifying_key();

    let public_b64 = URL_SAFE_NO_PAD.encode(verifying_key.as_bytes());
    let private_b64 = URL_SAFE_NO_PAD.encode(signing_key.to_bytes());

    (public_b64, private_b64)
}

/// Verifies an Ed25519 signature.
pub fn verify(data: &[u8], signature_b64: &str, public_key_b64: &str) -> Result<bool, String> {
    let sig_bytes = URL_SAFE_NO_PAD
        .decode(signature_b64)
        .map_err(|e| format!("Invalid signature encoding: {}", e))?;

    let sig_bytes: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "Signature must be 64 bytes".to_string())?;

    let pk_bytes = URL_SAFE_NO_PAD
        .decode(public_key_b64)
        .map_err(|e| format!("Invalid public key encoding: {}", e))?;

    let pk_bytes: [u8; 32] = pk_bytes
        .try_into()
        .map_err(|_| "Public key must be 32 bytes".to_string())?;

    let signature = Signature::from_bytes(&sig_bytes);
    let verifying_key = VerifyingKey::from_bytes(&pk_bytes)
        .map_err(|e| format!("Invalid public key: {}", e))?;

    Ok(verifying_key.verify(data, &signature).is_ok())
}

/// Computes SHA-256 hash of data.
/// Returns hex-encoded 32-byte digest.
pub fn hash_sha256(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

/// Signs `data` with an Ed25519 private key (base64url, 32-byte seed).
/// Returns (base64url public key, base64url 64-byte signature), the same encoding
/// the browser build produces, so either build verifies the other's signatures.
pub fn sign(data: &[u8], private_key_b64: &str) -> Result<(String, String), String> {
    let seed: [u8; 32] = URL_SAFE_NO_PAD
        .decode(private_key_b64)
        .map_err(|e| format!("Invalid private key encoding: {}", e))?
        .try_into()
        .map_err(|_| "Private key must be 32 bytes".to_string())?;

    let signing_key = SigningKey::from_bytes(&seed);
    let public_b64 = URL_SAFE_NO_PAD.encode(signing_key.verifying_key().as_bytes());
    let signature_b64 = URL_SAFE_NO_PAD.encode(signing_key.sign(data).to_bytes());

    Ok((public_b64, signature_b64))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The browser build's signature over the same hash with the same key. Ed25519 is
    /// deterministic, so the Rust signature must match it byte for byte.
    const FIXTURE_PATH: &str = "../src/test/fixtures/canvas-signatures.json";

    #[derive(serde::Deserialize)]
    struct CanvasSignatureFixture {
        #[serde(rename = "privateKey")]
        private_key: String,
        #[serde(rename = "publicKey")]
        public_key: String,
        #[serde(rename = "canvasHash")]
        canvas_hash: String,
        signature: String,
    }

    fn fixture() -> CanvasSignatureFixture {
        let text = std::fs::read_to_string(FIXTURE_PATH).expect("canvas signature fixture is committed");
        serde_json::from_str(&text).expect("canvas signature fixture is valid JSON")
    }

    #[test]
    fn a_signature_verifies_against_the_public_key_it_came_with() {
        let (public_key, private_key) = generate_keypair();

        let (signed_public, signature) = sign(b"canvas-hash", &private_key).unwrap();

        assert_eq!(signed_public, public_key);
        assert!(verify(b"canvas-hash", &signature, &public_key).unwrap());
        assert!(!verify(b"another-hash", &signature, &public_key).unwrap());
    }

    #[test]
    fn a_signature_made_here_is_the_same_bytes_the_browser_build_made() {
        let fixture = fixture();

        let (public_key, signature) = sign(fixture.canvas_hash.as_bytes(), &fixture.private_key).unwrap();

        assert_eq!(public_key, fixture.public_key);
        assert_eq!(signature, fixture.signature);
    }

    #[test]
    fn the_browser_signature_verifies_with_the_rust_verifier() {
        let fixture = fixture();

        assert!(verify(fixture.canvas_hash.as_bytes(), &fixture.signature, &fixture.public_key).unwrap());
    }

    #[test]
    fn a_malformed_private_key_is_refused() {
        assert!(sign(b"x", "not-a-key!!").is_err());
        assert!(sign(b"x", &URL_SAFE_NO_PAD.encode([1u8; 16])).is_err());
    }
}
