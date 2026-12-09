/** Profile private keys kept in IndexedDB, encrypted with the database key. */

import { get, set, del } from "idb-keyval";
import { decryptDbBlob, encryptDbBlob, getOrCreateDbKey } from "./db-key";
import { KEY_STORE, PROFILE_KEY_PREFIX } from "./key-slots";

/**
 * Stores a private key in IndexedDB for a profile.
 */
export async function storeProfilePrivateKey(
  profileId: string,
  privateKey: string
): Promise<void> {
  const key = await getOrCreateDbKey();
  const enc = new TextEncoder();
  const encoded = enc.encode(privateKey);
  const { ciphertext, iv } = await encryptDbBlob(encoded, key);
  await set(`${PROFILE_KEY_PREFIX}${profileId}`, { ciphertext, iv }, KEY_STORE);
}

/**
 * Removes a profile's private key from IndexedDB.
 */
export async function deleteProfilePrivateKey(profileId: string): Promise<void> {
  await del(`${PROFILE_KEY_PREFIX}${profileId}`, KEY_STORE);
}

/**
 * Retrieves a private key from IndexedDB for a profile.
 */
export async function getProfilePrivateKey(
  profileId: string
): Promise<string | undefined> {
  const stored = await get<any>(`${PROFILE_KEY_PREFIX}${profileId}`, KEY_STORE);
  if (!stored) return undefined;
  if (typeof stored === "string") {
    // Auto-migrate legacy plaintext key to encrypted format
    await storeProfilePrivateKey(profileId, stored);
    return stored;
  }
  if (stored.ciphertext && stored.iv) {
    const key = await getOrCreateDbKey();
    const decrypted = await decryptDbBlob(stored.ciphertext, stored.iv, key);
    const dec = new TextDecoder();
    return dec.decode(decrypted);
  }
  // The entry exists but has an unknown shape. Report that as a read failure,
  // not as "no key", so callers do not sign with nothing.
  throw new Error("The stored profile key is damaged and cannot be read");
}

/** The keys this browser could read, and the profiles whose stored key could not be read. */
export interface ProfilePrivateKeyList {
  keys: Array<{ profileId: string; privateKey: string }>;
  unreadableProfileIds: string[];
}

/**
 * Lists the stored profile private keys in IndexedDB. A key that cannot be read is
 * reported by profile id, so one damaged entry does not hide the others. Throws only
 * when no key can be read and at least one read failed.
 */
export async function listProfilePrivateKeys(): Promise<ProfilePrivateKeyList> {
  const { keys } = await import("idb-keyval");
  const allKeys = await keys(KEY_STORE);
  const readable: Array<{ profileId: string; privateKey: string }> = [];
  const unreadableProfileIds: string[] = [];
  let firstFailure: unknown;
  const dbKey = await getOrCreateDbKey();
  for (const k of allKeys) {
    if (typeof k !== "string" || !k.startsWith(PROFILE_KEY_PREFIX)) continue;
    const profileId = k.slice(PROFILE_KEY_PREFIX.length);
    try {
      const stored = await get<any>(k, KEY_STORE);
      if (!stored) continue;
      if (typeof stored === "string") {
        // Auto-migrate legacy plaintext key to encrypted format
        await storeProfilePrivateKey(profileId, stored);
        readable.push({ profileId, privateKey: stored });
      } else if (stored.ciphertext && stored.iv) {
        const decrypted = await decryptDbBlob(stored.ciphertext, stored.iv, dbKey);
        readable.push({ profileId, privateKey: new TextDecoder().decode(decrypted) });
      } else {
        // Same rule as getProfilePrivateKey: an unknown shape is a read failure, not "no key".
        throw new Error("The stored profile key is damaged and cannot be read");
      }
    } catch (err) {
      unreadableProfileIds.push(profileId);
      firstFailure ??= err;
    }
  }
  if (readable.length === 0 && firstFailure !== undefined) throw firstFailure;
  return { keys: readable, unreadableProfileIds };
}

/** Test-only: writes a raw value into a profile's key slot, to simulate a damaged key. */
export async function setRawProfileKeyForTesting(profileId: string, raw: unknown): Promise<void> {
  await set(`${PROFILE_KEY_PREFIX}${profileId}`, raw, KEY_STORE);
}
