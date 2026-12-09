import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { secureDispose } from "@/lib/secure-disposal";

const { invoke, closeAppStores, stopAutoSave } = vi.hoisted(() => ({
  invoke: vi.fn(),
  closeAppStores: vi.fn(),
  stopAutoSave: vi.fn(),
}));

vi.mock("@workspace/browser-backend", () => ({ closeAppStores, stopAutoSave }));
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

type DeleteRequest = { onsuccess?: () => void; onerror?: () => void; onblocked?: () => void };
type DeleteOutcome = "success" | "blocked" | "error" | Error;

interface FakeIndexedDbOptions {
  deleteFor?: (name: string) => DeleteOutcome;
  databases?: () => Promise<{ name?: string }[]>;
}

// Installs an IndexedDB stub. Each delete request settles on the next microtask, after the caller has set its handlers.
function installIndexedDb(options: FakeIndexedDbOptions = {}) {
  const deleteDatabase = vi.fn((name: string): DeleteRequest => {
    const outcome = options.deleteFor?.(name) ?? "success";
    if (outcome instanceof Error) throw outcome;
    const request: DeleteRequest = {};
    queueMicrotask(() => {
      if (outcome === "success") request.onsuccess?.();
      if (outcome === "blocked") request.onblocked?.();
      if (outcome === "error") request.onerror?.();
    });
    return request;
  });
  // Only expose databases() when the test asks for it, because the code checks for its presence.
  const fake = { deleteDatabase, ...(options.databases ? { databases: options.databases } : {}) };
  Object.defineProperty(window, "indexedDB", { value: fake, configurable: true, writable: true });
  return deleteDatabase;
}

function installCaches(stub: { keys: () => Promise<string[]>; delete: (name: string) => Promise<boolean> }) {
  Object.defineProperty(window, "caches", { value: stub, configurable: true });
}

let originalIndexedDb: PropertyDescriptor | undefined;

beforeEach(() => {
  originalIndexedDb = Object.getOwnPropertyDescriptor(window, "indexedDB");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.clearAllMocks();
  closeAppStores.mockResolvedValue(undefined);
  invoke.mockResolvedValue(undefined);
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  if (originalIndexedDb) Object.defineProperty(window, "indexedDB", originalIndexedDb);
  else Reflect.deleteProperty(window, "indexedDB");
  Reflect.deleteProperty(window, "caches");
  Reflect.deleteProperty(window, "__TAURI_INTERNALS__");
  vi.restoreAllMocks();
});

describe("erase outcome", () => {
  it("reports a clean erase as ok, with no failures and no console output", async () => {
    installIndexedDb();

    expect(await secureDispose()).toEqual({ ok: true, failures: [] });
    expect(console.error).not.toHaveBeenCalled();
  });

  it("reports database connections that fail to close, and logs the report", async () => {
    installIndexedDb();
    closeAppStores.mockRejectedValueOnce(new Error("close failed"));

    const report = await secureDispose();

    expect(report.ok).toBe(false);
    expect(report.failures).toEqual(["close database connections (close failed)"]);
    expect(console.error).toHaveBeenCalledWith("[secureDispose] Erase incomplete:", report.failures);
  });

});

describe("web storage", () => {
  it("reports localStorage that cannot be cleared", async () => {
    installIndexedDb();
    vi.spyOn(Storage.prototype, "clear").mockImplementationOnce(() => {
      throw new Error("storage denied");
    });

    expect((await secureDispose()).failures).toEqual(["localStorage (storage denied)"]);
  });

  it("reports storage that still has entries after it was cleared", async () => {
    installIndexedDb();
    localStorage.setItem("kept", "1");
    sessionStorage.setItem("kept", "1");
    vi.spyOn(Storage.prototype, "clear").mockImplementation(() => {});

    expect((await secureDispose()).failures).toEqual([
      "localStorage still has entries",
      "sessionStorage still has entries",
    ]);
  });

});

describe("IndexedDB deletion", () => {
  it("reports a database deletion that is blocked by an open connection", async () => {
    installIndexedDb({ deleteFor: (name) => (name === "keyval-store" ? "blocked" : "success") });

    expect((await secureDispose()).failures).toEqual([
      'IndexedDB "keyval-store" (deletion blocked by an open connection)',
    ]);
  });

  it("reports a database deletion request that fails", async () => {
    installIndexedDb({ deleteFor: (name) => (name === "pedigree_pro" ? "error" : "success") });

    expect((await secureDispose()).failures).toEqual(['IndexedDB "pedigree_pro" (deletion request failed)']);
  });

  it("reports a database deletion that throws straight away", async () => {
    installIndexedDb({
      deleteFor: (name) => (name === "pedigree-pro-keys" ? new Error("boom") : "success"),
    });

    expect((await secureDispose()).failures).toEqual(['IndexedDB "pedigree-pro-keys" (boom)']);
  });

});

describe("IndexedDB listing", () => {
  it("reports a failure to list databases, and still deletes the known ones", async () => {
    const deleteDatabase = installIndexedDb({
      databases: () => Promise.reject(new Error("no list")),
    });

    expect((await secureDispose()).failures).toEqual(["enumerate IndexedDB (no list)"]);
    expect(deleteDatabase).toHaveBeenCalledWith("pedigree-pro-db");
  });

  it("describes a non-Error rejection by its text", async () => {
    installIndexedDb({ databases: () => Promise.reject("plain text") });

    expect((await secureDispose()).failures).toEqual(["enumerate IndexedDB (plain text)"]);
  });

  it("also deletes databases it discovers that are not on the known list", async () => {
    const deleteDatabase = installIndexedDb({ databases: async () => [{ name: "extra-db" }, {}] });

    await secureDispose();

    expect(deleteDatabase).toHaveBeenCalledWith("extra-db");
    expect(deleteDatabase).not.toHaveBeenCalledWith(undefined);
  });

});

describe("caches and desktop wipe", () => {
  it("reports caches that cannot be deleted", async () => {
    installIndexedDb();
    installCaches({ keys: async () => ["cache-a", "cache-b"], delete: async (name) => name === "cache-a" });

    expect((await secureDispose()).failures).toEqual(['cache "cache-b"']);
  });

  it("reports a failure to list caches", async () => {
    installIndexedDb();
    installCaches({ keys: () => Promise.reject(new Error("no caches")), delete: async () => true });

    expect((await secureDispose()).failures).toEqual(["cache stores (no caches)"]);
  });

  it("asks the desktop shell to wipe its database, and reports a failed wipe", async () => {
    installIndexedDb();
    Object.defineProperty(window, "__TAURI_INTERNALS__", { value: {}, configurable: true });

    expect(await secureDispose()).toEqual({ ok: true, failures: [] });
    expect(invoke).toHaveBeenCalledWith("wipe_all_data");

    invoke.mockRejectedValueOnce(new Error("locked"));
    expect((await secureDispose()).failures).toEqual(["desktop database wipe (locked)"]);
  });
});
