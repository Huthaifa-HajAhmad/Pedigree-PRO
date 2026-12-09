/** AES-256-GCM symmetric encryption for export packages and share links. */

import { base64urlToBytes, bytesToBase64url } from "./encoding";

/**
 * Generates a random 256-bit (32-byte) symmetric key for XChaCha20-Poly1305.
 * @returns Uint8Array of 32 random bytes
 */
export function generateSymmetricKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

/**
 * Encrypts data with AES-256-GCM via the Web Crypto API.
 *
 * NOTE: This function uses AES-GCM (not XChaCha20-Poly1305 as the function
 * name might suggest), because XChaCha20 is not available in the standard
 * Web Crypto API. For XChaCha20-Poly1305, use the Rust backend (libsodium)
 * or the `@noble/ciphers` pure-JS library.
 *
 * AES-GCM provides authenticated encryption with a 12-byte IV.
 *
 * @param data String to encrypt
 * @param key 32-byte symmetric key (AES-256)
 * @returns { ciphertext: base64url string, nonce: base64url string (24 bytes, first 12 used as IV) }
 */
export async function encryptAesGcm(
  data: string,
  key: Uint8Array
): Promise<{ ciphertext: string; nonce: string }> {
  const nonce = crypto.getRandomValues(new Uint8Array(24)); // XChaCha20 nonce
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(key),
    { name: "AES-GCM" }, // Fallback to AES-GCM; XChaCha20 not in Web Crypto yet
    false,
    ["encrypt"]
  );
  const dataBytes = new TextEncoder().encode(data);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce.slice(0, 12) }, // AES-GCM uses 12-byte IV
    cryptoKey,
    dataBytes
  );
  return {
    ciphertext: bytesToBase64url(new Uint8Array(encrypted)),
    nonce: bytesToBase64url(nonce),
  };
}

/**
 * Decrypts data encrypted with encryptAesGcm().
 * @param ciphertextBase64url Base64url-encoded ciphertext
 * @param nonceBase64url Base64url-encoded nonce (24 bytes, first 12 used as IV)
 * @param key 32-byte symmetric key (AES-256)
 * @returns Decrypted plaintext string
 */
export async function decryptAesGcm(
  ciphertextBase64url: string,
  nonceBase64url: string,
  key: Uint8Array
): Promise<string> {
  const nonce = base64urlToBytes(nonceBase64url);
  const ciphertext = base64urlToBytes(ciphertextBase64url);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(key),
    { name: "AES-GCM" },
    false,
    ["decrypt"]
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(nonce.slice(0, 12)) },
    cryptoKey,
    new Uint8Array(ciphertext)
  );
  return new TextDecoder().decode(decrypted);
}
