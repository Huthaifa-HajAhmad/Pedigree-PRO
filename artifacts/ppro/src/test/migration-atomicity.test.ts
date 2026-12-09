import { describe, it, expect, beforeEach } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { applyMigrations, MIGRATIONS } from "../../../../lib/browser-backend/src/db/migrations";
import { query, queryOne, exec } from "../../../../lib/browser-backend/src/db/sql";
import { create_pedigree } from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { save_version } from "../../../../lib/browser-backend/src/commands/versionCommands";

function tableExists(name: string): boolean {
  return query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", [name]).length > 0;
}

function migrationRecorded(version: number): boolean {
  return query("SELECT version FROM _migrations WHERE version = ?", [version]).length > 0;
}

describe("migration atomicity (browser)", () => {
  beforeEach(async () => {
    await initDb();
  });

  it("rolls back a migration whose data backfill fails", () => {
    expect(() =>
      applyMigrations([
        [92, "092_backfill_fails", "CREATE TABLE probe_backfill (x INTEGER);", () => {
          throw new Error("backfill failed");
        }],
      ])
    ).toThrow("backfill failed");

    expect(tableExists("probe_backfill")).toBe(false);
    expect(migrationRecorded(92)).toBe(false);
  });

  it("backfills version counts for versions saved before the counts existed", () => {
    const canvas = JSON.stringify({ nodes: [{ id: "a" }, { id: "b" }], edges: [{ type: "couple" }] });
    const pedigree = create_pedigree({ title: "legacy-counts", canvas_data: canvas, creator_key: "key-legacy" });
    const saved = save_version({ pedigree_id: pedigree.id, input: { canvas_data: canvas, saver_key: "key-legacy" } });
    // Recreate a version saved before the counts existed: zero counts, and migration 8 not yet run.
    exec("UPDATE pedigree_versions SET nodes_count = 0, couple_count = 0 WHERE id = ?", [saved.id]);
    exec("DELETE FROM _migrations WHERE version = 8");

    applyMigrations(MIGRATIONS);

    const counts = queryOne<{ nodes_count: number; couple_count: number }>(
      "SELECT nodes_count, couple_count FROM pedigree_versions WHERE id = ?",
      [saved.id]
    );
    expect(counts).toEqual({ nodes_count: 2, couple_count: 1 });
    expect(migrationRecorded(8)).toBe(true);
  });

  it("leaves no partial schema when a migration fails midway", () => {
    expect(() =>
      applyMigrations([
        [90, "090_broken", "CREATE TABLE probe_partial (x INTEGER); ALTER TABLE no_such_table ADD COLUMN y INTEGER;"],
      ])
    ).toThrow();

    expect(tableExists("probe_partial")).toBe(false);
    expect(migrationRecorded(90)).toBe(false);
  });

  it("can re-run a failed migration after its cause is fixed, without a duplicate-table error", () => {
    expect(() =>
      applyMigrations([
        [90, "090_broken", "CREATE TABLE probe_partial (x INTEGER); ALTER TABLE no_such_table ADD COLUMN y INTEGER;"],
      ])
    ).toThrow();

    expect(() =>
      applyMigrations([[90, "090_fixed", "CREATE TABLE probe_partial (x INTEGER);"]])
    ).not.toThrow();
    expect(tableExists("probe_partial")).toBe(true);
    expect(migrationRecorded(90)).toBe(true);
  });

  it("records a successful migration together with its schema change", () => {
    applyMigrations([[91, "091_ok", "CREATE TABLE probe_ok (x INTEGER);"]]);

    expect(tableExists("probe_ok")).toBe(true);
    expect(migrationRecorded(91)).toBe(true);
  });
});
