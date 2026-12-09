import { describe, it, expect, beforeEach, vi } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { exec } from "../../../../lib/browser-backend/src/db/sql";
import { saveDb } from "../../../../lib/browser-backend/src/db/persistence";

// Counts full writes of the encrypted database. A test can hold a write open,
// get notified when one starts, or make the next write fail, as a full disk would.
const writer = vi.hoisted(() => ({
  writes: 0,
  hold: null as Promise<void> | null,
  onWriteStart: null as (() => void) | null,
  failNext: false,
}));

vi.mock("../../../../lib/browser-backend/node_modules/idb-keyval", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../lib/browser-backend/node_modules/idb-keyval")>();
  return {
    ...actual,
    set: async (key: IDBValidKey, value: unknown, store?: Parameters<typeof actual.set>[2]) => {
      if (key === "sqlcipher-data") {
        writer.writes += 1;
        writer.onWriteStart?.();
        if (writer.hold) await writer.hold;
        if (writer.failNext) {
          writer.failNext = false;
          throw new Error("disk full");
        }
      }
      return actual.set(key, value, store);
    },
  };
});

function insertPatient(name: string): string {
  return `INSERT INTO patients (first_name, last_name, sex) VALUES ('${name}', 'Test', 'female')`;
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("saving the browser database", () => {
  beforeEach(async () => {
    await initDb();
    exec("DELETE FROM patients");
    await saveDb();
    writer.writes = 0;
  });

  it("writes a change once", async () => {
    exec(insertPatient("Alice"));

    await saveDb();

    expect(writer.writes).toBe(1);
  });

  it("does not write the database for a statement that changes no rows", async () => {
    exec("DELETE FROM patients WHERE id = -1");

    await saveDb();

    expect(writer.writes).toBe(0);
  });

  it("does not write again when nothing changed since the last save", async () => {
    exec(insertPatient("Alice"));
    await saveDb();
    writer.writes = 0;

    await saveDb();
    await saveDb();

    expect(writer.writes).toBe(0);
  });

  it("writes once more after a running save, however many edits and calls arrive meanwhile", async () => {
    const gate = deferred();
    const firstWriteStarted = deferred();
    writer.hold = gate.promise;
    writer.onWriteStart = firstWriteStarted.resolve;

    exec(insertPatient("Alice"));
    const first = saveDb();
    await firstWriteStarted.promise;
    for (const name of ["Bob", "Carol", "Dan", "Eve", "Fay"]) {
      exec(insertPatient(name));
      void saveDb();
    }
    writer.hold = null;
    writer.onWriteStart = null;
    gate.resolve();
    await first;
    await saveDb();

    // One write for the save that was running, and one for everything that came after it.
    expect(writer.writes).toBe(2);
  });

  it("reports a failed write to the caller, and the next save writes the change", async () => {
    exec(insertPatient("Gina"));
    writer.failNext = true;

    await expect(saveDb()).rejects.toThrow("disk full");
    await saveDb();

    expect(writer.writes).toBe(2);
  });
});
