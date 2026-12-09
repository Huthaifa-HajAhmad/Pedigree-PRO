/** Sealed boxes: encrypts a share for one recipient's public key, and opens it with their private key. */

import { decryptAesGcm, encryptAesGcm } from "./aes-gcm";
import { base64urlToBytes, bytesToBase64url } from "./encoding";

/**
 * Encrypts data for a recipient using an X25519 Diffie-Hellman envelope.
 *
 * This is the canonical sharing encryption primitive per ADR-001.
 * It produces ciphertext that can be decrypted by the recipient's
 * Ed25519 private key.
 *
 * Protocol (hybrid X25519 + AES-256-GCM envelope):
 * 1. Convert recipient Ed25519 pk → X25519 pk
 * 2. Generate ephemeral X25519 keypair
 * 3. Compute shared secret via X25519 DH
 * 4. Derive AES-256-GCM key from shared secret (HKDF-SHA256)
 * 5. Encrypt data with AES-256-GCM
 * 6. Return { ephemeralPk, nonce, ciphertext } envelope
 *
 * This is interoperable with the Rust backend's sealed box implementation
 * and avoids the need for libsodium's Ed25519→Curve25519 conversion
 * functions which are not available in libsodium-wrappers@0.8.x.
 *
 * @param data String to encrypt
 * @param recipientPublicKeyBase64url Recipient's Ed25519 public key (base64url-encoded 32 bytes)
 * @returns JSON string of the encrypted envelope
 */
export async function sodiumSealBox(
  data: string,
  recipientPublicKeyBase64url: string
): Promise<string> {
  const { ed25519, x25519 } = await importSealBoxDeps();
  const ed25519PkBytes = base64urlToBytes(recipientPublicKeyBase64url);

  const recipientX25519Pk = ed25519.utils.toMontgomery(ed25519PkBytes);

  const ephemeralSk = x25519.utils.randomSecretKey();
  const ephemeralPk = x25519.getPublicKey(ephemeralSk);

  const sharedSecret = x25519.getSharedSecret(ephemeralSk, recipientX25519Pk);

  const aesKey = await deriveSealboxKey(ephemeralPk, sharedSecret);

  const { ciphertext, nonce } = await encryptAesGcm(data, aesKey);

  const envelope = {
    v: 2,
    ephemeral_pk: bytesToBase64url(ephemeralPk),
    nonce,
    ciphertext,
  };

  return btoa(JSON.stringify(envelope));
}

/**
 * Decrypts data sealed with sodiumSealBox().
 *
 * @param sealedCiphertext Base64-encoded JSON envelope or base64url sealed box
 * @param recipientPrivateKeyBase64url Recipient's Ed25519 private key (base64url-encoded 32 bytes)
 * @returns Decrypted plaintext string
 */
export async function sodiumOpenSealedBox(
  sealedCiphertext: string,
  recipientPrivateKeyBase64url: string
): Promise<string> {
  const { ed25519, x25519 } = await importSealBoxDeps();
  const ed25519SkBytes = base64urlToBytes(recipientPrivateKeyBase64url);

  const recipientX25519Sk = ed25519.utils.toMontgomerySecret(ed25519SkBytes);

  let envelope: { v: number; ephemeral_pk: string; nonce: string; ciphertext: string };
  try {
    envelope = JSON.parse(atob(sealedCiphertext));
  } catch {
    throw new Error("Invalid sealed box: unable to parse envelope");
  }

  if (envelope.v !== 2) {
    throw new Error(`Unsupported sealed box version: ${envelope.v}`);
  }

  const ephemeralPk = base64urlToBytes(envelope.ephemeral_pk);

  const sharedSecret = x25519.getSharedSecret(recipientX25519Sk, ephemeralPk);

  const aesKey = await deriveSealboxKey(ephemeralPk, sharedSecret);

  return await decryptAesGcm(envelope.ciphertext, envelope.nonce, aesKey);
}

async function importSealBoxDeps() {
  const mod = await import("@noble/curves/ed25519.js");
  return { ed25519: mod.ed25519, x25519: mod.x25519 };
}

function ensureArrayBuffer(data: Uint8Array): ArrayBuffer {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

/**
 * Derives a 32-byte AES-256 key from a shared secret for sealed box encryption.
 * Uses HKDF-SHA256 with the ephemeral public key as salt and a fixed info string.
 */
async function deriveSealboxKey(
  ephemeralPk: Uint8Array,
  sharedSecret: Uint8Array
): Promise<Uint8Array> {
  const salt = ephemeralPk;
  const info = new TextEncoder().encode("PedigreePro-SealBox-v2");

  const prk = await crypto.subtle.sign(
    "HMAC",
    await crypto.subtle.importKey(
      "raw",
      ensureArrayBuffer(salt),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    ),
    ensureArrayBuffer(sharedSecret)
  );

  const hmacKey = await crypto.subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const okm = await crypto.subtle.sign("HMAC", hmacKey, new Uint8Array([...info, 0x01]));
  return new Uint8Array(okm);
}
