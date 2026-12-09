/** Encrypts and decrypts unsaved canvas drafts, using a draft key that is itself encrypted with the database key. */

import { get, set } from "idb-keyval";
import { decryptAesGcm, encryptAesGcm } from "@workspace/crypto";
import { decryptDbBlob, encryptDbBlob, getOrCreateDbKey } from "./db-key";
import { DRAFT_KEY_NAME, KEY_STORE } from "./key-slots";

async function getOrCreateDraftKey(): Promise<Uint8Array> {
  const masterKey = await getOrCreateDbKey();
  const stored = await get<any>(DRAFT_KEY_NAME, KEY_STORE);
  if (stored) {
    if (stored instanceof Uint8Array && stored.length === 32) {
      // Auto-migrate legacy unencrypted draft key to encrypted format
      const { ciphertext, iv } = await encryptDbBlob(stored, masterKey);
      await set(DRAFT_KEY_NAME, { ciphertext, iv }, KEY_STORE);
      return stored;
    }
    if (stored.ciphertext && stored.iv) {
      const decrypted = await decryptDbBlob(stored.ciphertext, stored.iv, masterKey);
      if (decrypted.length === 32) {
        return decrypted;
      }
    }
  }
  const newKey = new Uint8Array(32);
  crypto.getRandomValues(newKey);
  const { ciphertext, iv } = await encryptDbBlob(newKey, masterKey);
  await set(DRAFT_KEY_NAME, { ciphertext, iv }, KEY_STORE);
  return newKey;
}

export async function encryptDraft(payload: string): Promise<string> {
  const key = await getOrCreateDraftKey();
  const { ciphertext, nonce } = await encryptAesGcm(payload, key);
  return JSON.stringify({ ciphertext, nonce });
}

export async function decryptDraft(encrypted: string): Promise<string> {
  const parsed = JSON.parse(encrypted);
  if (parsed && typeof parsed === "object" && parsed.ciphertext && parsed.nonce) {
    const key = await getOrCreateDraftKey();
    return await decryptAesGcm(parsed.ciphertext, parsed.nonce, key);
  }
  throw new Error("Invalid encrypted draft payload");
}

export async function getRawDraftKeyStorageForTesting(): Promise<any> {
  return await get<any>(DRAFT_KEY_NAME, KEY_STORE);
}
