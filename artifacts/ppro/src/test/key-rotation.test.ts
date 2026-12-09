import { describe, it, expect, beforeEach, vi } from "vitest";
import { get, set } from "../../../../lib/browser-backend/node_modules/idb-keyval";
import { generateEd25519Keypair } from "@workspace/crypto";

/**
 * Restarts are simulated by reloading every browser-backend module, so each start
 * begins with no in-memory state and reads only what IndexedDB holds. The fake
 * IndexedDB survives the reload, the same way a browser keeps its storage.
 */
/**
 * Every app started in this file. Each one runs timers (auto-save, debounced saves) that
 * keep writing to the shared fake IndexedDB, so every one must be stopped before the next test.
 */
const startedApps: Array<{ db: { stopAutoSave: () => void } }> = [];

async function startApp() {
  const backend = await import("../../../../lib/browser-backend/src/index");
  await backend.initDb();
  const keySlots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
  const keyRewrite = await import("../../../../lib/browser-backend/src/db/key-rewrite");
  const rotation = await import("../../../../lib/browser-backend/src/key-rotation");
  const db = { ...backend, rewriteStoredDatabase: keyRewrite.rewriteStoredDatabase };
  const crypto = { ...backend, ...keySlots };
  const started = { db, commands: backend, rotation, crypto };
  startedApps.push(started);
  return started;
}

async function restart(previous: { db: { stopAutoSave: () => void } }) {
  previous.db.stopAutoSave();
  vi.resetModules();
  return startApp();
}

function storedKeyRecord(crypto: { KEY_STORE: unknown; DB_KEY_NAME: string }) {
  return get(crypto.DB_KEY_NAME, crypto.KEY_STORE as never);
}

describe("rotating the browser database key", () => {
  let app: Awaited<ReturnType<typeof startApp>>;

  beforeEach(async () => {
    for (const started of startedApps.splice(0)) started.db.stopAutoSave();
    vi.resetModules();
    const { clearKeyStoreForTesting } = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
    await clearKeyStoreForTesting();
    app = await startApp();
  });

  it("keeps every pedigree readable after the rotation and a restart", async () => {
    const { commands, db } = app;
    const pedigree = commands.create_pedigree({ title: "Rotated family", creator_key: "anonymous" });
    await db.saveDb();

    await commands.rotate_key();
    const next = await restart(app);

    expect(next.commands.get_pedigree({ id: pedigree.id }).title).toBe("Rotated family");
  });

  it("replaces the stored key and leaves no journal behind", async () => {
    const { commands, crypto, db } = app;
    commands.create_patient({ first_name: "A", last_name: "B" });
    await db.saveDb();
    const before = await storedKeyRecord(crypto);

    await commands.rotate_key();

    const after = await storedKeyRecord(crypto);
    expect(after).toBeDefined();
    expect(after).not.toEqual(before);
    expect(await get("db-key-rotation", crypto.KEY_STORE as never)).toBeUndefined();
  });

  it("keeps a stored profile key readable and its signatures unchanged", async () => {
    const { commands, db, crypto } = app;
    const signer = await generateEd25519Keypair();
    await crypto.storeProfilePrivateKey("rotating-profile", signer.privateKey);
    const hash = "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b";
    const beforeRotation = await commands.sign_canvas_hash({ profile_id: "rotating-profile", canvas_hash: hash });
    await db.saveDb();

    await commands.rotate_key();
    const next = await restart(app);

    const afterRotation = await next.commands.sign_canvas_hash({ profile_id: "rotating-profile", canvas_hash: hash });
    expect(afterRotation).toEqual(beforeRotation);
  });

  it("keeps an unsaved draft readable after the rotation", async () => {
    const { commands, crypto } = app;
    const draft = await crypto.encryptDraft(JSON.stringify({ canvas: "unsaved edit" }));

    await commands.rotate_key();
    const next = await restart(app);

    expect(JSON.parse(await next.crypto.decryptDraft(draft))).toEqual({ canvas: "unsaved edit" });
  });

  it("keeps passphrase backups restorable and safety copies usable after the rotation", async () => {
    const { commands, db } = app;
    const pedigree = commands.create_pedigree({ title: "Before rotation", creator_key: "anonymous" });
    await db.saveDb();
    const backup = await commands.backup_database({ passphrase: "correct horse" });
    await commands.restore_database({ backup_data: backup, passphrase: "correct horse" });
    const [snapshot] = await commands.get_safety_snapshots();
    expect(snapshot).toBeDefined();

    await commands.rotate_key();
    await commands.restore_database({ backup_data: backup, passphrase: "correct horse" });
    await commands.restore_safety_snapshot({ snapshot_id: snapshot!.id });

    expect(commands.list_pedigrees().map((p) => p.id)).toContain(pedigree.id);
  });

  it("does not restore a backup made without a passphrase once the key has been rotated", async () => {
    const { commands, db } = app;
    commands.create_pedigree({ title: "Before rotation", creator_key: "anonymous" });
    await db.saveDb();
    const backup = await commands.backup_database({});

    await commands.rotate_key();

    await expect(commands.restore_database({ backup_data: backup })).rejects.toThrow();
  });

  it("finishes a rotation that was interrupted right after the new key was staged", async () => {
    const { commands, db, rotation } = app;
    commands.create_pedigree({ title: "Interrupted early", creator_key: "anonymous" });
    await db.saveDb();

    await rotation.beginDbKeyRotation();
    const next = await restart(app);

    expect(next.commands.list_pedigrees().map((p) => p.title)).toContain("Interrupted early");
    expect(await get("db-key-rotation", next.crypto.KEY_STORE as never)).toBeUndefined();
  });

  it("finishes a rotation that was interrupted after every record and the database were re-encrypted", async () => {
    const { commands, db, rotation } = app;
    commands.create_pedigree({ title: "Interrupted late", creator_key: "anonymous" });
    await db.saveDb();

    await rotation.beginDbKeyRotation();
    await rotation.reencryptDbKeyRotation(db.rewriteStoredDatabase);
    const next = await restart(app);

    expect(next.commands.list_pedigrees().map((p) => p.title)).toContain("Interrupted late");
    expect(await get("db-key-rotation", next.crypto.KEY_STORE as never)).toBeUndefined();
  });

  it("keeps the old data readable when a rotation fails, and a later start finishes it", async () => {
    const { commands, db, rotation } = app;
    commands.create_pedigree({ title: "Failed rotation", creator_key: "anonymous" });
    await db.saveDb();

    await expect(
      rotation.rotateDbKey(async () => {
        throw new Error("disk full");
      }),
    ).rejects.toThrow("disk full");
    const next = await restart(app);

    expect(next.commands.list_pedigrees().map((p) => p.title)).toContain("Failed rotation");
  });

  it("reports an unreadable rotation journal as an unreadable key when a database is stored", async () => {
    const { commands, db, crypto: slots } = app;
    commands.create_pedigree({ title: "Damaged journal", creator_key: "anonymous" });
    await db.saveDb();
    const wrappingKey = await globalThis.crypto.subtle.generateKey({ name: "AES-KW", length: 256 }, true, ["wrapKey", "unwrapKey"]);
    const damagedJournal = {
      wrappingKey: new Uint8Array(await globalThis.crypto.subtle.exportKey("raw", wrappingKey)),
      wrappedKey: globalThis.crypto.getRandomValues(new Uint8Array(40)),
    };
    await set("db-key-rotation", damagedJournal, slots.KEY_STORE as never);
    app.db.stopAutoSave();
    vi.resetModules();

    const backend = await import("../../../../lib/browser-backend/src/index");

    await expect(backend.initDb()).rejects.toMatchObject({ name: "DatabaseKeyUnreadableError" });
    expect(await get("db-key-rotation", slots.KEY_STORE as never)).toEqual(damagedJournal);
  });

  it("runs one rotation when two are requested at the same time", async () => {
    const { commands, db } = app;
    commands.create_pedigree({ title: "Double request", creator_key: "anonymous" });
    await db.saveDb();

    await Promise.all([commands.rotate_key(), commands.rotate_key()]);
    const next = await restart(app);

    expect(next.commands.list_pedigrees().map((p) => p.title)).toContain("Double request");
  });
});
