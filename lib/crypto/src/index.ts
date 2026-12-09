/**
 * Pedigree PRO — Shared Cryptographic Primitives
 *
 * Provides Ed25519 signing/verification, SHA-256 content hashing,
 * symmetric encryption, and libsodium sealed boxes for all environments.
 *
 * Per ADR-001 (Trust Model) and ADR-003 (Database Strategy):
 * - Ed25519 keypairs for profile identity and provenance signatures
 * - SHA-256 for content-addressable integrity (canvas_hash)
 * - libsodium crypto_box_seal for end-to-end encrypted sharing
 * - AES-256-GCM for symmetric encryption of export packages
 *
 * Dependencies: @noble/ed25519, @noble/hashes, libsodium-wrappers
 *
 * This file is the package's public entry point. Each primitive lives in its own module.
 */

export { generateEd25519Keypair, getPublicKeyFromPrivate, signData, verifySignature } from "./ed25519";
export { computeHash } from "./hash";
export { generateSymmetricKey, encryptAesGcm, decryptAesGcm } from "./aes-gcm";
export { sodiumSealBox, sodiumOpenSealedBox } from "./sealed-box";
export { bytesToBase64url, base64urlToBytes } from "./encoding";
export { deriveKeyFromPassphrase } from "./pbkdf2";
