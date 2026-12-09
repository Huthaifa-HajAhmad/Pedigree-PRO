/** Moves the stored database blob to a new encryption key during a key rotation. */

import { get, set } from "idb-keyval";
import { encryptDbBlob } from "../crypto-store/db-key";
import { openWithAnyKey } from "../key-rotation";
import { enqueueSave } from "./persistence";
import { DB_KEY, DB_STORE, dbState } from "./state";

/**
 * Re-encrypts the stored database blob under `target`, for a key rotation. The blob may
 * still be under one of `candidates`. It runs in the save queue, so no save writes with
 * a half-switched key. Once the blob is written, the database key moves to `target`.
 */
export function rewriteStoredDatabase(candidates: CryptoKey[], target: CryptoKey): Promise<void> {
  return enqueueSave(async () => {
    const stored = await get<{ ciphertext: Uint8Array; iv: Uint8Array } | null>(DB_KEY, DB_STORE);
    if (stored) {
      const plain = await openWithAnyKey(stored.ciphertext, stored.iv, candidates);
      if (!plain) {
        throw new Error("The stored database cannot be opened with the current or the new encryption key.");
      }
      const { ciphertext, iv } = await encryptDbBlob(plain, target);
      await set(DB_KEY, { ciphertext, iv }, DB_STORE);
    }
    dbState.key = target;
  }, "[rewriteStoredDatabase] Error re-encrypting database:");
}
