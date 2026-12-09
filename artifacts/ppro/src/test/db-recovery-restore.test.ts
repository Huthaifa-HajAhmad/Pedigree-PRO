import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { get, set, del } from "../../../../lib/browser-backend/node_modules/idb-keyval";
import type { StoredDbKey } from "../../../../lib/browser-backend/src/crypto-store/db-key";

/**
 * Restores a backup into a browser whose stored database key can no longer be read.
 * A page reload is simulated by resetting every browser-backend module; the fake
 * IndexedDB keeps its contents across the reload, as a real browser does.
 */

const PASSPHRASE = "correct horse battery staple";

type Backend = typeof import("../../../../lib/browser-backend/src/index");

const runningApps: Backend[] = [];

async function loadBackend(): Promise<Backend> {
  return import("../../../../lib/browser-backend/src/index");
}

async function startApp(): Promise<Backend> {
  const backend = await loadBackend();
  await backend.initDb();
  runningApps.push(backend);
  return backend;
}

/** Stops the timers of every started app and forgets all module state, as a reload does. */
function reloadPage(): void {
  for (const backend of runningApps.splice(0)) backend.stopAutoSave();
  vi.resetModules();
}

/** A key record the app cannot unwrap: a real wrapping key beside bytes that are not a wrapped key. */
async function unreadableKeyRecord(): Promise<StoredDbKey> {
  const wrappingKey = await crypto.subtle.generateKey({ name: "AES-KW", length: 256 }, true, ["wrapKey", "unwrapKey"]);
  return {
    wrappingKey: new Uint8Array(await crypto.subtle.exportKey("raw", wrappingKey)),
    wrappedKey: crypto.getRandomValues(new Uint8Array(40)),
  };
}

/** Replaces the stored key with one that cannot be read. The encrypted database stays in place. */
async function damageStoredKey(): Promise<void> {
  const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
  await set(slots.DB_KEY_NAME, await unreadableKeyRecord(), slots.KEY_STORE);
}

/** Builds a passphrase-protected v2 backup of arbitrary database bytes, with a low iteration count for speed. */
async function v2BackupOf(bytes: Uint8Array, passphrase: string): Promise<string> {
  const { deriveKeyFromPassphrase, encryptDbBlob } = await import("../../../../lib/browser-backend/src/crypto-store/db-key");
  const { bytesToBase64 } = await import("../../../../lib/browser-backend/src/commands/sharing/encoding");
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const iterations = 1_000;
  const key = await deriveKeyFromPassphrase(passphrase, salt, iterations);
  const { ciphertext, iv } = await encryptDbBlob(bytes, key);
  return JSON.stringify({
    v: "ppro-encrypted-backup-v2",
    kdf: "PBKDF2-HMAC-SHA512",
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
    created_at: new Date().toISOString(),
  });
}

/** Makes a backup of a database with one patient, then leaves the page in the unreadable-key state. */
async function backupThenDamageKey(): Promise<string> {
  const app = await startApp();
  app.create_patient({ first_name: "Restored", last_name: "Patient" });
  await app.saveDb();
  const backup = await app.backup_database({ passphrase: PASSPHRASE });
  reloadPage();
  await damageStoredKey();
  return backup;
}

async function expectStartupToFail(): Promise<void> {
  const backend = await loadBackend();
  await expect(backend.initDb()).rejects.toMatchObject({ name: "DatabaseKeyUnreadableError" });
}

async function readStoredRecords() {
  const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
  const state = await import("../../../../lib/browser-backend/src/db/state");
  return {
    key: await get(slots.DB_KEY_NAME, slots.KEY_STORE),
    blob: await get(state.DB_KEY, state.DB_STORE),
  };
}

afterEach(() => {
  for (const backend of runningApps.splice(0)) backend.stopAutoSave();
  vi.resetModules();
});

describe("restoring a backup over an unreadable key", () => {
  beforeEach(async () => {
    // The fake IndexedDB is shared by every test in this file, so each test starts with nothing stored.
    const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
    const state = await import("../../../../lib/browser-backend/src/db/state");
    await slots.clearKeyStoreForTesting();
    await del(state.DB_KEY, state.DB_STORE);
  });

  it("opens the backup's data after a restart, under a new key", async () => {
    const backup = await backupThenDamageKey();
    const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
    const damagedKey = await get(slots.DB_KEY_NAME, slots.KEY_STORE);
    await expectStartupToFail();

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    await recovery.restoreBackupWithNewKey(backup, PASSPHRASE);

    expect(await get(slots.DB_KEY_NAME, slots.KEY_STORE)).not.toEqual(damagedKey);
    reloadPage();
    const restarted = await startApp();
    expect(restarted.list_patients().map((patient) => patient.first_name)).toEqual(["Restored"]);
  });

  it("removes a rotation journal left over from before the restore", async () => {
    const backup = await backupThenDamageKey();
    await expectStartupToFail();
    const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
    const { generateAesKey, wrapDbKeyForStorage } = await import("../../../../lib/browser-backend/src/crypto-store/db-key");
    await set("db-key-rotation", await wrapDbKeyForStorage(await generateAesKey()), slots.KEY_STORE);

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    await recovery.restoreBackupWithNewKey(backup, PASSPHRASE);

    expect(await get("db-key-rotation", slots.KEY_STORE)).toBeUndefined();
  });

  it("explains that an older device-key backup needs this device's original key, not a page reload", async () => {
    await backupThenDamageKey();
    await expectStartupToFail();
    const { bytesToBase64 } = await import("../../../../lib/browser-backend/src/commands/sharing/encoding");
    const deviceKeyBackup = JSON.stringify({
      v: "ppro-encrypted-backup-v1",
      ciphertext: bytesToBase64(crypto.getRandomValues(new Uint8Array(64))),
      iv: bytesToBase64(crypto.getRandomValues(new Uint8Array(12))),
    });

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    const failure = recovery.restoreBackupWithNewKey(deviceKeyBackup);

    await expect(failure).rejects.toThrow(
      "This older backup can only be opened with this device's original key, so use a newer passphrase backup instead.",
    );
    await expect(failure).rejects.not.toThrow("Reload the page");
  });

  it("keeps the unreadable key and the stored database when the passphrase is wrong", async () => {
    const backup = await backupThenDamageKey();
    await expectStartupToFail();
    const before = await readStoredRecords();

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    await expect(recovery.restoreBackupWithNewKey(backup, "wrong passphrase")).rejects.toThrow();

    expect(await readStoredRecords()).toEqual(before);
  });

  it("keeps the unreadable key and the stored database when the decrypted file is not SQLite", async () => {
    await backupThenDamageKey();
    await expectStartupToFail();
    const before = await readStoredRecords();
    const notADatabase = await v2BackupOf(new TextEncoder().encode("this is plain text, not a database"), PASSPHRASE);

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    await expect(recovery.restoreBackupWithNewKey(notADatabase, PASSPHRASE)).rejects.toThrow(/not a database|Invalid database file/);

    expect(await readStoredRecords()).toEqual(before);
  });

  it("rejects a valid SQLite file that is not a Pedigree PRO database, and keeps the stored records", async () => {
    await backupThenDamageKey();
    await expectStartupToFail();
    const before = await readStoredRecords();
    const { loadSqlJs } = await import("../../../../lib/browser-backend/src/db/init");
    const SQL = await loadSqlJs();
    const emptySqlite = new SQL.Database().export();
    const otherApp = await v2BackupOf(new Uint8Array(emptySqlite), PASSPHRASE);

    const recovery = await import("../../../../lib/browser-backend/src/db/recovery");
    await expect(recovery.restoreBackupWithNewKey(otherApp, PASSPHRASE)).rejects.toThrow(/Not a Pedigree PRO database/);

    expect(await readStoredRecords()).toEqual(before);
  });
});
