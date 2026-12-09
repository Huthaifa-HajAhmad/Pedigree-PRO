import { describe, it, expect } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { MIGRATIONS } from "../../../../lib/browser-backend/src/db/migrations";
import { query } from "../../../../lib/browser-backend/src/db/sql";

describe("Browser Database Migrations (Fresh Install)", () => {
  it("applies every registered migration when creating a database", async () => {
    await initDb();

    const applied = query("SELECT version, name FROM _migrations ORDER BY version");
    expect(applied).toEqual(MIGRATIONS.map(([version, name]) => ({ version, name })));

    const columnNames = query<{ name: string }>("PRAGMA table_info(pedigree_versions)").map(({ name }) => name);

    expect(columnNames).toContain("nodes_count");
    expect(columnNames).toContain("couple_count");
    expect(columnNames).toContain("canvas_data");
    expect(columnNames).toContain("version_number");
  });
});
