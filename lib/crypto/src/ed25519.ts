/** Creates Ed25519 keypairs and signs or verifies data with them (profile identity and provenance). */

import { getPublicKey, sign, verify, utils as ed25519Utils } from "@noble/ed25519";
import { base64urlToBytes, bytesToBase64url } from "./encoding";

/**
 * Generates a new Ed25519 keypair.
 * @returns { publicKey: base64url string, privateKey: base64url string }
 */
export async function generateEd25519Keypair(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  const privateKeyBytes = ed25519Utils.randomPrivateKey();
  const publicKeyBytes = await getPublicKey(privateKeyBytes);
  return {
    publicKey: bytesToBase64url(publicKeyBytes),
    privateKey: bytesToBase64url(privateKeyBytes),
  };
}

/**
 * Derives the Ed25519 public key from a private key.
 * @param privateKeyBase64url Base64url-encoded 32-byte Ed25519 private key
 * @returns Base64url-encoded 32-byte Ed25519 public key
 */
export async function getPublicKeyFromPrivate(
  privateKeyBase64url: string
): Promise<string> {
  const privateKeyBytes = base64urlToBytes(privateKeyBase64url);
  const publicKeyBytes = await getPublicKey(privateKeyBytes);
  return bytesToBase64url(publicKeyBytes);
}

/**
 * Signs arbitrary data with an Ed25519 private key.
 * @param data String or object to sign (object will be JSON-serialized)
 * @param privateKeyBase64url Base64url-encoded 32-byte Ed25519 private key
 * @returns Base64url-encoded 64-byte Ed25519 signature
 */
export async function signData(
  data: string | object,
  privateKeyBase64url: string
): Promise<string> {
  const message = typeof data === "string" ? data : JSON.stringify(data);
  const messageBytes = new TextEncoder().encode(message);
  const privateKeyBytes = base64urlToBytes(privateKeyBase64url);
  const signatureBytes = await sign(messageBytes, privateKeyBytes);
  return bytesToBase64url(signatureBytes);
}

/**
 * Verifies an Ed25519 signature.
 * @param data Original string or object that was signed
 * @param signatureBase64url Base64url-encoded 64-byte Ed25519 signature
 * @param publicKeyBase64url Base64url-encoded 32-byte Ed25519 public key
 * @returns true if signature is valid
 */
export async function verifySignature(
  data: string | object,
  signatureBase64url: string,
  publicKeyBase64url: string
): Promise<boolean> {
  try {
    const message = typeof data === "string" ? data : JSON.stringify(data);
    const messageBytes = new TextEncoder().encode(message);
    const signatureBytes = base64urlToBytes(signatureBase64url);
    const publicKeyBytes = base64urlToBytes(publicKeyBase64url);
    return await verify(signatureBytes, messageBytes, publicKeyBytes);
  } catch {
    return false;
  }
}
