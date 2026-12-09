/**
 * Pedigree PRO — Browser database key rotation.
 *
 * Replaces the database encryption key and re-encrypts every record that uses it:
 * the database blob, stored profile private keys, the draft key and the safety copies.
 *
 * Why a journal: the database blob and the key live in different IndexedDB databases,
 * and one write cannot change both. So the rotation works in four steps:
 *   1. Write the new key to a journal slot. The old key stays stored and keeps working.
 *   2. Re-encrypt every profile key, the draft key and the safety copies, one record
 *      at a time. Each record is readable with the old key or the new key.
 *   3. Re-encrypt the database blob. Its one write is the point where it moves over.
 *   4. Store the new key in the key slot, then delete the journal.
 * An interruption at any step leaves every record readable. The next start runs
 * finishDbKeyRotation, which picks up from the journal and does steps 2 to 4 again.
 */

import { get, set, del, keys, type UseStore } from "idb-keyval";
import {
  DB_KEY_NAME,
  DB_KEY_ROTATION_JOURNAL,
  DRAFT_KEY_NAME,
  KEY_STORE,
  PROFILE_KEY_PREFIX,
} from "./crypto-store/key-slots";
import {
  DatabaseKeyUnreadableError,
  decryptDbBlob,
  encryptDbBlob,
  generateAesKey,
  setStagedDbKey,
  unwrapDbKeyFromStorage,
  wrapDbKeyForStorage,
  type StoredDbKey,
} from "./crypto-store/db-key";
import { SAFETY_STORE } from "./db/app-store";
import { DB_KEY, DB_STORE } from "./db/state";

const SAFETY_PREFIX = "pre_restore_";

/**
 * Re-encrypts the stored database blob under `target`. The blob may still be under any
 * of `candidates`, so each one is tried. Implemented in db/key-rewrite.ts.
 */
export type RewriteDatabase = (candidates: CryptoKey[], target: CryptoKey) => Promise<void>;

interface EncryptedRecord {
  ciphertext: Uint8Array;
  iv: Uint8Array;
}

let rotationInFlight: Promise<void> | null = null;

/** Replaces the database key. A request made while one is running gets the same run. */
export function rotateDbKey(rewriteDatabase: RewriteDatabase): Promise<void> {
  if (!rotationInFlight) {
    rotationInFlight = runRotation(rewriteDatabase).finally(() => {
      rotationInFlight = null;
    });
  }
  return rotationInFlight;
}

async function runRotation(rewriteDatabase: RewriteDatabase): Promise<void> {
  // Finish any rotation that failed earlier in this session first. Starting a new one
  // over a half-finished rotation would leave some records under a key nothing holds.
  await finishDbKeyRotation(rewriteDatabase);
  await beginDbKeyRotation();
  await finishDbKeyRotation(rewriteDatabase);
}

/** Step 1: writes the new key to the journal. The old key stays in use until the switch. */
export async function beginDbKeyRotation(): Promise<void> {
  const newKey = await generateAesKey();
  await set(DB_KEY_ROTATION_JOURNAL, await wrapDbKeyForStorage(newKey), KEY_STORE);
  setStagedDbKey(newKey);
}

/** Steps 2 to 4. Safe to run again after an interruption. Does nothing when no rotation is pending. */
export async function finishDbKeyRotation(rewriteDatabase: RewriteDatabase): Promise<void> {
  const journal = await get<StoredDbKey>(DB_KEY_ROTATION_JOURNAL, KEY_STORE);
  if (!journal) return;
  await reencryptDbKeyRotation(rewriteDatabase);
  await promoteDbKeyRotation();
}

/** Steps 2 and 3: re-encrypts every record, then the database blob, under the journal's key. */
export async function reencryptDbKeyRotation(rewriteDatabase: RewriteDatabase): Promise<void> {
  const journal = await get<StoredDbKey>(DB_KEY_ROTATION_JOURNAL, KEY_STORE);
  if (!journal) return;
  // If the journal key cannot be read while a database is stored, the database cannot be
  // re-encrypted. Report it as an unreadable key so the recovery screen can show.
  const newKey = await unwrapDbKeyFromStorage(journal).catch(async (error: unknown) => {
    if (await get(DB_KEY, DB_STORE)) throw new DatabaseKeyUnreadableError();
    throw error;
  });
  setStagedDbKey(newKey);
  const oldKey = await storedDbKey();
  const candidates = oldKey ? [newKey, oldKey] : [newKey];
  await reencryptKeyStoreRecords(candidates, newKey);
  await reencryptSafetyCopies(candidates, newKey);
  await rewriteDatabase(candidates, newKey);
}

/** Step 4: the new key becomes the stored key, and the journal is removed. */
export async function promoteDbKeyRotation(): Promise<void> {
  const journal = await get<StoredDbKey>(DB_KEY_ROTATION_JOURNAL, KEY_STORE);
  if (!journal) return;
  await set(DB_KEY_NAME, journal, KEY_STORE);
  await del(DB_KEY_ROTATION_JOURNAL, KEY_STORE);
  setStagedDbKey(null);
}

/**
 * Opens an encrypted record with the first candidate key that fits it. Returns null
 * when none does, which means the record was already unreadable.
 */
export async function openWithAnyKey(
  ciphertext: Uint8Array,
  iv: Uint8Array,
  candidates: CryptoKey[],
): Promise<Uint8Array | null> {
  for (const key of candidates) {
    try {
      return await decryptDbBlob(ciphertext, iv, key);
    } catch {
      // This is not the key for the record. Try the next candidate.
    }
  }
  return null;
}

async function storedDbKey(): Promise<CryptoKey | null> {
  const stored = await get<StoredDbKey>(DB_KEY_NAME, KEY_STORE);
  return stored ? unwrapDbKeyFromStorage(stored) : null;
}

async function reencryptKeyStoreRecords(candidates: CryptoKey[], target: CryptoKey): Promise<void> {
  const names = (await keys(KEY_STORE)).filter(
    (name): name is string =>
      typeof name === "string" && (name === DRAFT_KEY_NAME || name.startsWith(PROFILE_KEY_PREFIX)),
  );
  for (const name of names) {
    await reencryptRecord(KEY_STORE, name, candidates, target);
  }
}

async function reencryptSafetyCopies(candidates: CryptoKey[], target: CryptoKey): Promise<void> {
  const names = (await keys(SAFETY_STORE)).filter(
    (name): name is string => typeof name === "string" && name.startsWith(SAFETY_PREFIX),
  );
  for (const name of names) {
    await reencryptRecord(SAFETY_STORE, name, candidates, target);
  }
}

async function reencryptRecord(
  store: UseStore,
  name: string,
  candidates: CryptoKey[],
  target: CryptoKey,
): Promise<void> {
  const record = await get<Partial<EncryptedRecord>>(name, store);
  // Records that were never encrypted are migrated when they are next read.
  if (!record?.ciphertext || !record.iv) return;
  const plain = await openWithAnyKey(record.ciphertext, record.iv, candidates);
  if (!plain) {
    console.warn(`[key-rotation] ${name} cannot be opened with the old or the new key and was left as it is.`);
    return;
  }
  const { ciphertext, iv } = await encryptDbBlob(plain, target);
  await set(name, { ...record, ciphertext, iv }, store);
}
