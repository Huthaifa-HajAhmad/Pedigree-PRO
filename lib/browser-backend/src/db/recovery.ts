/**
 * Recovery for a browser database whose stored key cannot be read. The app cannot start
 * in that state, so these functions do not go through the startup check.
 */

import { get, set, del } from "idb-keyval";
import { decodeBackupPayload } from "../commands/backupPayload";
import {
  decryptDbBlob,
  encryptDbBlob,
  generateAesKey,
  unwrapDbKeyFromStorage,
  wrapDbKeyForStorage,
  type StoredDbKey,
} from "../crypto-store/db-key";
import { DB_KEY_NAME, DB_KEY_ROTATION_JOURNAL, KEY_STORE } from "../crypto-store/key-slots";
import { openValidCandidate } from "./blob";
import { loadSqlJs } from "./init";
import { DB_KEY, DB_STORE } from "./state";

/** Where the restored key and database wait until they have been read back and checked. */
const STAGED_KEY_NAME = "db-key-restore";
const STAGED_BLOB_NAME = "sqlcipher-data-restore";

interface SealedDatabase {
  ciphertext: Uint8Array;
  iv: Uint8Array;
}

/**
 * Restores a backup under a new database key.
 *
 * The new key and database are first written beside the old ones and read back. Nothing
 * is replaced until that check passes, so a wrong passphrase or a file that is not a
 * Pedigree PRO database leaves the old key and database as they were.
 *
 * The database is replaced before the key. If the page stops between the two writes, the
 * old key is still unreadable, so the recovery screen shows again and the backup can be
 * restored once more.
 */
export async function restoreBackupWithNewKey(backupData: string, passphrase?: string): Promise<void> {
  const dbBytes = await decodeBackupPayload(backupData, passphrase);
  const newKey = await generateAesKey();
  const sealed = await encryptDbBlob(dbBytes, newKey);
  const storedKey = await wrapDbKeyForStorage(newKey);

  await set(STAGED_KEY_NAME, storedKey, KEY_STORE);
  await set(STAGED_BLOB_NAME, sealed, DB_STORE);
  await checkStagedDatabase();

  await set(DB_KEY, sealed, DB_STORE);
  await set(DB_KEY_NAME, storedKey, KEY_STORE);
  // A rotation journal left from before the restore holds an old key. It must not run after the restore.
  await del(DB_KEY_ROTATION_JOURNAL, KEY_STORE);
  await del(STAGED_BLOB_NAME, DB_STORE);
  await del(STAGED_KEY_NAME, KEY_STORE);
}

/** Reads the staged key and database back, and checks that they open as a Pedigree PRO database. */
async function checkStagedDatabase(): Promise<void> {
  const stagedKey = await get<StoredDbKey>(STAGED_KEY_NAME, KEY_STORE);
  const staged = await get<SealedDatabase>(STAGED_BLOB_NAME, DB_STORE);
  if (!stagedKey || !staged) {
    throw new Error("The restored database could not be read back from this device.");
  }
  const key = await unwrapDbKeyFromStorage(stagedKey);
  const bytes = await decryptDbBlob(staged.ciphertext, staged.iv, key);
  const SQL = await loadSqlJs();
  openValidCandidate(SQL.Database, bytes).close();
}
