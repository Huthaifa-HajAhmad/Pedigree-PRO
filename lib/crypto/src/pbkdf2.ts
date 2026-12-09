/** Derives a key from a passphrase with PBKDF2-HMAC-SHA512 (used when no OS keychain exists). */

import { base64urlToBytes, bytesToBase64url } from "./encoding";

/**
 * Derives a key from a passphrase using PBKDF2-HMAC-SHA512.
 * Used for browser mode where OS keychain is unavailable.
 * @param passphrase User-provided passphrase
 * @param salt Random salt (base64url)
 * @param iterations Number of PBKDF2 iterations (default: 256,000)
 * @param keyLengthBytes Desired output key length (default: 32 bytes)
 * @returns { derivedKey: base64url, salt: base64url }
 */
export async function deriveKeyFromPassphrase(
  passphrase: string,
  salt?: string,
  iterations: number = 256_000,
  keyLengthBytes: number = 32
): Promise<{ derivedKey: string; salt: string }> {
  const saltBytes = salt
    ? base64urlToBytes(salt)
    : crypto.getRandomValues(new Uint8Array(32));

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new Uint8Array(saltBytes),
      iterations,
      hash: "SHA-512",
    },
    keyMaterial,
    keyLengthBytes * 8
  );

  return {
    derivedKey: bytesToBase64url(new Uint8Array(derivedBits)),
    salt: bytesToBase64url(saltBytes),
  };
}
