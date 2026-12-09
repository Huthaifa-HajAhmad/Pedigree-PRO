import { describe, it, expect, beforeEach, vi } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { exec, query } from "../../../../lib/browser-backend/src/db/sql";
import { backup_database, restore_database } from "../../../../lib/browser-backend/src/commands/backup-commands";
import { restore_safety_snapshot, get_safety_snapshots } from "../../../../lib/browser-backend/src/commands/safety-snapshots";

// Lets a test make writes to the safety-copy store fail, as a full disk would.
const failure = vi.hoisted(() => ({ safetyWrites: false }));

vi.mock("../../../../lib/browser-backend/node_modules/idb-keyval", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../lib/browser-backend/node_modules/idb-keyval")>();
  const { SAFETY_STORE } = await import("../../../../lib/browser-backend/src/db/app-store");
  return {
    ...actual,
    set: (key: IDBValidKey, value: unknown, store?: Parameters<typeof actual.set>[2]) => {
      if (failure.safetyWrites && store === SAFETY_STORE) {
        return Promise.reject(new Error("disk full"));
      }
      return actual.set(key, value, store);
    },
  };
});

async function clearSafetySnapshots(): Promise<void> {
  const { clear } = await import("../../../../lib/browser-backend/node_modules/idb-keyval");
  const { SAFETY_STORE } = await import("../../../../lib/browser-backend/src/db/app-store");
  await clear(SAFETY_STORE);
}

function patientNames(): string[] {
  return query<{ first_name: string }>("SELECT first_name FROM patients ORDER BY id").map(
    (row) => row.first_name
  );
}

describe("restore safety copy", () => {
  beforeEach(async () => {
    await initDb();
    exec("DELETE FROM patients");
    await clearSafetySnapshots();
    failure.safetyWrites = false;
  });

  it("aborts the restore and keeps current data when the safety copy cannot be saved", async () => {
    exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Alice', 'Smith', 'female')");
    const backup = await backup_database();
    exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Bob', 'Jones', 'male')");

    failure.safetyWrites = true;
    await expect(restore_database({ backup_data: backup })).rejects.toThrow(/safety copy/i);
    failure.safetyWrites = false;

    expect(patientNames()).toEqual(["Alice", "Bob"]);
  });

  it("saves the current data as a new safety copy before a safety snapshot is restored", async () => {
    exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Alice', 'Smith', 'female')");
    const backup = await backup_database();
    await restore_database({ backup_data: backup });
    const [firstSnapshot] = await get_safety_snapshots();
    expect(firstSnapshot).toBeDefined();

    // Make sure the next snapshot gets a different id (ids are based on the time).
    await new Promise((resolve) => setTimeout(resolve, 5));
    exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Bob', 'Jones', 'male')");
    await restore_safety_snapshot({ snapshot_id: firstSnapshot!.id });
    expect(patientNames()).toEqual(["Alice"]);
    expect(await get_safety_snapshots()).toHaveLength(2);

    // The newest safety copy must hold the data as it was before that restore.
    const [newestSnapshot] = await get_safety_snapshots();
    await restore_safety_snapshot({ snapshot_id: newestSnapshot!.id });
    expect(patientNames()).toEqual(["Alice", "Bob"]);
  });
});
