import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { exec, query } from "../../../../lib/browser-backend/src/db/sql";
import { import_pedigree_native } from "../../../../lib/browser-backend/src/commands/import-pedigree-native";
import { withTransaction } from "../../../../lib/browser-backend/src/commands/types";

const PPRO_IMPORT = JSON.stringify({
  format_version: "1.0",
  export_type: "pedigree",
  pedigree: {
    title: "Imported family",
    canvas_data: null,
    canvas_hash: null,
    notes: null,
    node_annotations: [
      { node_id: "n1", affected_status: "affected", carrier_status: "unknown", clinical_notes: "note" },
    ],
    phenotypes: [],
    version_history: [
      {
        version_number: 1,
        label: "v1",
        canvas_data: "{}",
        canvas_hash: null,
        saver_key: null,
        saver_signature: null,
        created_at: "2026-01-01T00:00:00Z",
      },
    ],
  },
  provenance: {
    creator_key: "",
    creator_signature: null,
    exported_at: "2026-01-01T00:00:00Z",
    exported_by_key: "",
    export_signature: null,
  },
});

function countRows(sql: string): number {
  return query<{ n: number }>(sql)[0]?.n ?? 0;
}

describe("native .ppro import atomicity (browser)", () => {
  beforeEach(async () => {
    await initDb();
    exec("DELETE FROM pedigree_node_annotations");
    exec("DELETE FROM pedigree_versions");
    exec("DELETE FROM pedigrees");
  });

  afterEach(() => {
    exec("DROP TRIGGER IF EXISTS fail_version");
  });

  it("leaves no pedigree or annotations behind when a version insert fails", async () => {
    exec("CREATE TRIGGER fail_version BEFORE INSERT ON pedigree_versions BEGIN SELECT RAISE(ABORT, 'forced failure'); END;");

    await expect(import_pedigree_native({ path: PPRO_IMPORT })).rejects.toThrow(/forced failure/);

    expect(countRows("SELECT COUNT(*) AS n FROM pedigrees")).toBe(0);
    expect(countRows("SELECT COUNT(*) AS n FROM pedigree_node_annotations")).toBe(0);
  });

  it("imports the pedigree, its version and its annotations when nothing fails", async () => {
    const created = await import_pedigree_native({ path: PPRO_IMPORT });

    expect(created.title).toBe("Imported family");
    expect(countRows(`SELECT COUNT(*) AS n FROM pedigree_versions WHERE pedigree_id = ${created.id}`)).toBe(1);
    expect(countRows(`SELECT COUNT(*) AS n FROM pedigree_node_annotations WHERE pedigree_id = ${created.id}`)).toBe(1);
  });
});

describe("withTransaction nesting (browser)", () => {
  beforeEach(async () => {
    await initDb();
    exec("DELETE FROM patients");
  });

  it("rolls back only the inner work when a nested transaction fails", () => {
    withTransaction(() => {
      exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Outer', 'Kept', 'female')");
      expect(() =>
        withTransaction(() => {
          exec("INSERT INTO patients (first_name, last_name, sex) VALUES ('Inner', 'Lost', 'male')");
          throw new Error("inner boom");
        })
      ).toThrow("inner boom");
    });

    const names = query<{ first_name: string }>("SELECT first_name FROM patients").map((r) => r.first_name);
    expect(names).toEqual(["Outer"]);
  });
});
