/** Names of the IndexedDB store and the records the crypto store keeps in it. */

import { createAppStore } from "../db/app-store";

export const KEY_STORE = createAppStore("pedigree-pro-keys", "keys");
export const DB_KEY_NAME = "db-encryption-key";
/** Each profile's private key is stored under this prefix plus the profile id. */
export const PROFILE_KEY_PREFIX = "ppro:profile_private_key:";
export const DRAFT_KEY_NAME = "ppro:draft_encryption_key";

export async function clearKeyStoreForTesting(): Promise<void> {
  const { clear } = await import("idb-keyval");
  await clear(KEY_STORE);
}
