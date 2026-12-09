// Real IndexedDB (fake-indexeddb) so that database deletes wait for open connections, as they do in the browser.
import "fake-indexeddb/auto";
import * as backend from "@workspace/browser-backend";
import { afterEach, describe, expect, it } from "vitest";
import { secureDispose } from "@/lib/secure-disposal";

async function databaseNames(): Promise<string[]> {
  return (await indexedDB.databases()).map((db) => db.name ?? "");
}

afterEach(() => {
  backend.stopAutoSave();
});

describe("erase while the running app holds its database open", () => {
  it("removes the encrypted database even though the app's connection is still open", async () => {
    await backend.initDb();
    await backend.saveDb();
    expect(await databaseNames()).toContain("pedigree-pro-db");

    const report = await secureDispose();

    expect(report.failures).toEqual([]);
    expect(report.ok).toBe(true);
    expect(await databaseNames()).not.toContain("pedigree-pro-db");
  });
});
