import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { get, keys, set } from "../../../../lib/browser-backend/node_modules/idb-keyval";
import { SAFETY_STORE } from "../../../../lib/browser-backend/src/db/app-store";
import { secureDispose } from "@/lib/secure-disposal";

/**
 * "Start over" after the stored key cannot be read. It must remove the database, every
 * key, the safety copies and the drafts, and the next start must come up empty.
 */

type Backend = typeof import("../../../../lib/browser-backend/src/index");

const runningApps: Backend[] = [];

async function startApp(): Promise<Backend> {
  const backend = await import("../../../../lib/browser-backend/src/index");
  await backend.initDb();
  runningApps.push(backend);
  return backend;
}

/** A page reload drops every database connection the old page held. */
async function reloadPage(): Promise<void> {
  for (const backend of runningApps.splice(0)) {
    backend.stopAutoSave();
    await backend.closeAppStores();
  }
  vi.resetModules();
}

afterEach(async () => {
  await reloadPage();
  localStorage.clear();
});

describe("starting over after the key cannot be read", () => {
  it("removes the database, keys, safety copies and drafts, and the next start comes up empty", async () => {
    const app = await startApp();
    app.create_patient({ first_name: "Erased", last_name: "Patient" });
    await app.saveDb();
    await app.storeProfilePrivateKey("profile-1", "private-key-material");
    await app.encryptDraft("unsaved canvas");
    await set("pre_restore_1", { ciphertext: new Uint8Array(4), iv: new Uint8Array(12), created_at: "2026-01-01" }, SAFETY_STORE);
    localStorage.setItem("haplopainter_draft_canvas", "{}");
    const slots = await import("../../../../lib/browser-backend/src/crypto-store/key-slots");
    const state = await import("../../../../lib/browser-backend/src/db/state");
    await set(slots.DB_KEY_NAME, { wrappedKey: new Uint8Array(40), wrappingKey: new Uint8Array(32) }, slots.KEY_STORE);
    await reloadPage();

    const report = await secureDispose();

    expect(report).toEqual({ ok: true, failures: [] });
    expect(await get(state.DB_KEY, state.DB_STORE)).toBeUndefined();
    expect(await get(slots.DB_KEY_NAME, slots.KEY_STORE)).toBeUndefined();
    expect(await get(`${slots.PROFILE_KEY_PREFIX}profile-1`, slots.KEY_STORE)).toBeUndefined();
    expect(await get(slots.DRAFT_KEY_NAME, slots.KEY_STORE)).toBeUndefined();
    expect(await keys(SAFETY_STORE)).toEqual([]);
    expect(localStorage.length).toBe(0);

    const fresh = await startApp();
    expect(fresh.list_patients()).toEqual([]);
  });
});
