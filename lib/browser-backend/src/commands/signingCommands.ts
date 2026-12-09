/**
 * Pedigree PRO — Signing canvas hashes with a profile's key (browser build).
 *
 * The private key stays inside this module. Callers get back the public key and the
 * signature only. Desktop builds do the same job in Rust (profile_signing.rs), so both
 * builds produce the same signature bytes.
 */

import { getPublicKeyFromPrivate, signData } from "@workspace/crypto";
import { getProfilePrivateKey } from "../crypto-store/profile-keys";

/** The public key that signed a canvas hash, and the signature (both base64url). */
export interface CanvasSignature {
  public_key: string;
  signature: string;
}

/** A canvas hash is the lowercase hex SHA-256 that `computeHash` produces. */
const CANVAS_HASH_PATTERN = /^[0-9a-f]{64}$/;

/**
 * Signs a canvas hash with a profile's stored key. Returns null when the profile has
 * no key. A key that exists but cannot be read throws, so nothing is saved unsigned.
 */
export async function sign_canvas_hash(args: {
  profile_id: string;
  canvas_hash: string;
}): Promise<CanvasSignature | null> {
  if (!CANVAS_HASH_PATTERN.test(args.canvas_hash)) {
    throw new Error("canvas_hash must be a 64-character lowercase hex SHA-256 digest");
  }
  const privateKey = await getProfilePrivateKey(args.profile_id);
  if (privateKey === undefined) return null;
  return {
    public_key: await getPublicKeyFromPrivate(privateKey),
    signature: await signData(args.canvas_hash, privateKey),
  };
}
