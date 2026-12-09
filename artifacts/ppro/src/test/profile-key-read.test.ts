import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Fake IndexedDB key store, so a test can write a damaged entry directly.
const keyStore = vi.hoisted(() => new Map<string, unknown>());
const invoke = vi.hoisted(() => vi.fn());

// Mocked through the browser backend's own copy of idb-keyval, the one crypto-store imports.
vi.mock("../../../../lib/browser-backend/node_modules/idb-keyval", () => ({
  createStore: () => ({}),
  get: async (key: string) => keyStore.get(key),
  set: async (key: string, value: unknown) => {
    keyStore.set(key, value);
  },
  del: async (key: string) => {
    keyStore.delete(key);
  },
  keys: async () => Array.from(keyStore.keys()),
}));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

import { getProfilePrivateKey as browserGetProfileKey } from "../../../../lib/browser-backend/src/crypto-store/profile-keys";
import * as backendClient from "../../../../lib/api-client-react/src/index";

const clientSignCanvasHash = backendClient.signCanvasHash;

const PROFILE_ID = "profile-under-test";
const ENTRY_KEY = `ppro:profile_private_key:${PROFILE_ID}`;
const CANVAS_HASH = "3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b";

describe("reading a profile's private key distinguishes 'no key' from 'read failed'", () => {
  beforeEach(() => {
    keyStore.clear();
    invoke.mockReset();
  });

  describe("browser store", () => {
    it("returns undefined when the profile has no stored key", async () => {
      expect(await browserGetProfileKey(PROFILE_ID)).toBeUndefined();
    });

    it("throws when the stored entry is damaged, instead of reporting 'no key'", async () => {
      keyStore.set(ENTRY_KEY, { unexpected: true });

      await expect(browserGetProfileKey(PROFILE_ID)).rejects.toThrow();
    });
  });

  describe("client in desktop mode", () => {
    beforeEach(() => {
      (globalThis as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    });
    afterEach(() => {
      delete (globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    });

    it("asks the desktop to sign and gets back only the public key and signature", async () => {
      invoke.mockResolvedValueOnce({ public_key: "signer-public", signature: "signed" });

      expect(await clientSignCanvasHash(PROFILE_ID, CANVAS_HASH)).toEqual({ publicKey: "signer-public", signature: "signed" });
      expect(invoke).toHaveBeenCalledWith("sign_canvas_hash", { profile_id: PROFILE_ID, canvas_hash: CANVAS_HASH });
    });

    it("returns null when the desktop reports that the profile has no key", async () => {
      invoke.mockResolvedValueOnce(null);

      expect(await clientSignCanvasHash(PROFILE_ID, CANVAS_HASH)).toBeNull();
    });

    it("throws when the desktop cannot read the key, so nothing is saved unsigned", async () => {
      invoke.mockRejectedValueOnce(new Error("Failed to retrieve profile private key from OS keychain: locked"));

      await expect(clientSignCanvasHash(PROFILE_ID, CANVAS_HASH)).rejects.toThrow(/keychain: locked/);
    });
  });

  it("gives the JS client no way to read a private key", () => {
    const clientExports = Object.keys(backendClient);

    expect(clientExports).not.toContain("getProfilePrivateKey");
    expect(clientExports).not.toContain("listProfilePrivateKeys");
  });
});
