/** The database encryption key: creating it, wrapping it for storage, deriving it from a passphrase, and encrypting the database blob. */

import { get, set, del } from "idb-keyval";
import { DB_KEY_NAME, KEY_STORE } from "./key-slots";
import { DB_KEY, DB_STORE } from "../db/state";

const PASSPHRASE_SALT_NAME = "passphrase-salt";

/**
 * The database key while a key rotation is running in this tab. New writes must use
 * it, because the stored key is switched only at the end of the rotation.
 */
let stagedDbKey: CryptoKey | null = null;

/** Sets or clears the key that new writes use while a rotation is running. */
export function setStagedDbKey(key: CryptoKey | null): void {
  stagedDbKey = key;
}

/**
 * Converts a Uint8Array to an ArrayBuffer for Web Crypto API consumption.
 * Handles the TypeScript 5.9 Uint8Array<ArrayBuffer> generic correctly.
 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Generates a random 256-bit AES key for database encryption.
 */
export async function generateAesKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

/**
 * Generates a random 256-bit AES key for key wrapping (AES-KW).
 */
async function generateWrappingKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-KW", length: 256 }, true, [
    "wrapKey",
    "unwrapKey",
  ]);
}

/**
 * Derives an AES key from a passphrase using PBKDF2-HMAC-SHA512.
 */
export async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations = 256_000
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveBits", "deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-512",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

/**
 * Exports a CryptoKey to raw bytes.
 */
async function exportKey(key: CryptoKey): Promise<Uint8Array> {
  const raw = await crypto.subtle.exportKey("raw", key);
  return new Uint8Array(raw);
}

/**
 * Imports raw bytes to a wrapping CryptoKey (AES-KW).
 */
async function importWrappingKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", toArrayBuffer(raw), "AES-KW", true, [
    "wrapKey",
    "unwrapKey",
  ]);
}

/**
 * Wraps a key with another key using AES-KW.
 */
async function wrapKey(
  keyToWrap: CryptoKey,
  wrappingKey: CryptoKey
): Promise<Uint8Array> {
  const wrapped = await crypto.subtle.wrapKey("raw", keyToWrap, wrappingKey, {
    name: "AES-KW",
  });
  return new Uint8Array(wrapped);
}

/**
 * Unwraps a key with another key using AES-KW.
 */
async function unwrapKey(
  wrappedKey: Uint8Array,
  wrappingKey: CryptoKey
): Promise<CryptoKey> {
  return crypto.subtle.unwrapKey(
    "raw",
    toArrayBuffer(wrappedKey),
    wrappingKey,
    { name: "AES-KW" },
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
}

/**
 * Thrown when the stored key cannot be read while an encrypted database is stored. The
 * recovery screen recognises this error by its name.
 */
export class DatabaseKeyUnreadableError extends Error {
  override name = "DatabaseKeyUnreadableError";

  constructor() {
    super(
      "The database key cannot be read, but an encrypted database is stored. The key was kept so the data is not lost. Reload the page to try again."
    );
  }
}

/**
 * Gets or creates the database encryption key.
 * If a passphrase is provided, the key is derived from it.
 * Otherwise, a random key is generated and stored in IndexedDB.
 */
export async function getOrCreateDbKey(
  passphrase?: string
): Promise<CryptoKey> {
  if (!passphrase && stagedDbKey) return stagedDbKey;
  if (passphrase) {
    let salt = await get<Uint8Array>(PASSPHRASE_SALT_NAME, KEY_STORE);
    if (!salt) {
      salt = crypto.getRandomValues(new Uint8Array(32));
      await set(PASSPHRASE_SALT_NAME, salt, KEY_STORE);
    }
    return deriveKeyFromPassphrase(passphrase, salt);
  }

  // No passphrase: wrap the DB key with a randomly generated wrapping key before storing
  // SECURITY NOTE: When no passphrase is set, both the wrapping key and the wrapped DB key
  // are stored side-by-side in IndexedDB. This provides at-rest obfuscation only, NOT
  // confidentiality. An attacker with IndexedDB access can trivially unwrap the key.
  // For real protection, require a passphrase or use WebAuthn-derived keys.
  const stored = await get<{ wrappedKey: Uint8Array; wrappingKey: Uint8Array } | null>(
    DB_KEY_NAME,
    KEY_STORE
  );
  if (stored) {
    const readable = await unwrapDbKeyFromStorage(stored).catch(() => null);
    if (readable) return readable;
  }
  // A stored database needs a key. When the key is missing or cannot be read, the key
  // record is kept and the error is reported, instead of replacing the key.
  if (await get(DB_KEY, DB_STORE)) {
    throw new DatabaseKeyUnreadableError();
  }
  if (stored) {
    // No database depends on the unreadable key, so a new key can take its place.
    console.warn("Clearing corrupted wrapping key, generating new one...");
    await del(DB_KEY_NAME, KEY_STORE);
  }

  const dbKey = await generateAesKey();
  await set(DB_KEY_NAME, await wrapDbKeyForStorage(dbKey), KEY_STORE);
  return dbKey;
}

/** A database key as it is kept in IndexedDB: wrapped, with the wrapping key beside it. */
export interface StoredDbKey {
  wrappedKey: Uint8Array;
  wrappingKey: Uint8Array;
}

/** Wraps a database key so it can be stored in IndexedDB. */
export async function wrapDbKeyForStorage(dbKey: CryptoKey): Promise<StoredDbKey> {
  const wrappingKey = await generateWrappingKey();
  return {
    wrappedKey: await wrapKey(dbKey, wrappingKey),
    wrappingKey: await exportKey(wrappingKey),
  };
}

/** Turns a stored database key back into a usable key. Throws when the record is damaged. */
export async function unwrapDbKeyFromStorage(stored: StoredDbKey): Promise<CryptoKey> {
  const wrappingKey = await importWrappingKey(stored.wrappingKey);
  return unwrapKey(stored.wrappedKey, wrappingKey);
}

export async function getPassphraseSalt(): Promise<Uint8Array | null> {
  const salt = await get<Uint8Array>(PASSPHRASE_SALT_NAME, KEY_STORE);
  return salt ?? null;
}

/**
 * Encrypts a database blob (Uint8Array) using AES-256-GCM.
 */
export async function encryptDbBlob(
  data: Uint8Array,
  key: CryptoKey
): Promise<{ ciphertext: Uint8Array; iv: Uint8Array }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(data)
  );
  return { ciphertext: new Uint8Array(ciphertext), iv };
}

/**
 * Decrypts a database blob using AES-256-GCM.
 */
export async function decryptDbBlob(
  ciphertext: Uint8Array,
  iv: Uint8Array,
  key: CryptoKey
): Promise<Uint8Array> {
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );
  return new Uint8Array(decrypted);
}
