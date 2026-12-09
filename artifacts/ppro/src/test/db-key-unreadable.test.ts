import { describe, it, expect, beforeEach } from "vitest";
import { get, set, del } from "../../../../lib/browser-backend/node_modules/idb-keyval";
import {
  getOrCreateDbKey,
  encryptDbBlob,
  decryptDbBlob,
  unwrapDbKeyFromStorage,
  type StoredDbKey,
} from "../../../../lib/browser-backend/src/crypto-store/db-key";
import { DB_KEY_NAME, KEY_STORE, clearKeyStoreForTesting } from "../../../../lib/browser-backend/src/crypto-store/key-slots";
import { DB_KEY, DB_STORE } from "../../../../lib/browser-backend/src/db/state";

/**
 * A stored key the app cannot read. The wrapping key is valid, but the wrapped key bytes
 * are not a real wrapped key, so unwrapping fails (the same failure as a damaged record).
 */
async function unreadableKeyRecord(): Promise<StoredDbKey> {
  const wrappingKey = await crypto.subtle.generateKey({ name: "AES-KW", length: 256 }, true, ["wrapKey", "unwrapKey"]);
  return {
    wrappingKey: new Uint8Array(await crypto.subtle.exportKey("raw", wrappingKey)),
    wrappedKey: crypto.getRandomValues(new Uint8Array(40)),
  };
}

describe("reading the stored database key", () => {
  beforeEach(async () => {
    await clearKeyStoreForTesting();
    await del(DB_KEY, DB_STORE);
  });

  it("returns the stored key when it can be read", async () => {
    const first = await getOrCreateDbKey();
    const sealed = await encryptDbBlob(new Uint8Array([1, 2, 3]), first);

    const again = await getOrCreateDbKey();

    expect(await decryptDbBlob(sealed.ciphertext, sealed.iv, again)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("replaces an unreadable key when no database is stored", async () => {
    await set(DB_KEY_NAME, await unreadableKeyRecord(), KEY_STORE);

    const key = await getOrCreateDbKey();

    const replacement = await unwrapDbKeyFromStorage((await get<StoredDbKey>(DB_KEY_NAME, KEY_STORE))!);
    const sealed = await encryptDbBlob(new Uint8Array([7]), key);
    expect(await decryptDbBlob(sealed.ciphertext, sealed.iv, replacement)).toEqual(new Uint8Array([7]));
  });

  it("creates a key when nothing is stored yet", async () => {
    const key = await getOrCreateDbKey();

    const stored = await get<StoredDbKey>(DB_KEY_NAME, KEY_STORE);
    const sealed = await encryptDbBlob(new Uint8Array([9]), key);
    const reread = await unwrapDbKeyFromStorage(stored!);
    expect(await decryptDbBlob(sealed.ciphertext, sealed.iv, reread)).toEqual(new Uint8Array([9]));
  });

  it("refuses to create a new key when the key record is missing but a database is stored", async () => {
    const databaseBlob = { ciphertext: new Uint8Array(32), iv: new Uint8Array(12) };
    await set(DB_KEY, databaseBlob, DB_STORE);

    await expect(getOrCreateDbKey()).rejects.toMatchObject({ name: "DatabaseKeyUnreadableError" });

    expect(await get(DB_KEY_NAME, KEY_STORE)).toBeUndefined();
    expect(await get(DB_KEY, DB_STORE)).toEqual(databaseBlob);
  });

  it("keeps an unreadable key and throws a clear error when a database is stored", async () => {
    const damaged = await unreadableKeyRecord();
    const databaseBlob = { ciphertext: new Uint8Array(32), iv: new Uint8Array(12) };
    await set(DB_KEY_NAME, damaged, KEY_STORE);
    await set(DB_KEY, databaseBlob, DB_STORE);

    await expect(getOrCreateDbKey()).rejects.toThrow(/key cannot be read.*was kept/);

    expect(await get(DB_KEY_NAME, KEY_STORE)).toEqual(damaged);
    expect(await get(DB_KEY, DB_STORE)).toEqual(databaseBlob);
  });
});
