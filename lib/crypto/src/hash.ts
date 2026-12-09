/** SHA-256 hashing, used to check that a canvas has not changed. */

import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";

/**
 * Computes SHA-256 hash of data for content-addressable integrity.
 * Used for canvas_hash in pedigrees and pedigree_versions.
 * @param data String to hash
 * @returns Hex-encoded 32-byte SHA-256 digest
 */
export function computeHash(data: string): string {
  const dataBytes = new TextEncoder().encode(data);
  return bytesToHex(sha256(dataBytes));
}
