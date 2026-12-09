/** Applies the database schema migrations in order, and records which ones have run. */

import { countNodesAndCouples } from "../version-counts";
import {
  MIGRATION_001,
  MIGRATION_002,
  MIGRATION_003,
  MIGRATION_004,
  MIGRATION_005,
  MIGRATION_006,
  MIGRATION_008,
} from "./migration-scripts";
import { exec, query } from "./sql";

/**
 * A migration is [version, name, sql]. The optional fourth item is a data backfill:
 * code that fills in values plain SQL cannot compute. It runs in the same transaction.
 */
export type MigrationStep = [number, string, string, (() => void)?];

/**
 * Runs the migration SQL files.
 * Reuses the same migrations as the Rust backend.
 */
export async function runMigrations(): Promise<void> {
  applyMigrations(MIGRATIONS);
}

/**
 * Applies each migration that is not yet recorded in `_migrations`, in order.
 * Exported so the atomicity tests can run a deliberately failing migration.
 */
export function applyMigrations(migrations: MigrationStep[]): void {
  // Ensure the migrations tracking table exists
  exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = query<{ version: number }>("SELECT version FROM _migrations");
  const appliedSet = new Set(applied.map((r) => r.version));

  for (const [version, name, sql, backfill] of migrations) {
    if (appliedSet.has(version)) continue;
    // The schema change and its record are kept together or not at all. Without
    // this, a crash between them leaves the schema changed but the migration
    // unrecorded, so the next start fails with "duplicate column".
    exec("BEGIN TRANSACTION");
    try {
      exec(sql);
      backfill?.();
      exec("INSERT INTO _migrations (version, name) VALUES (?, ?)", [version, name]);
      exec("COMMIT");
    } catch (e) {
      exec("ROLLBACK");
      throw e;
    }
  }
}

/** Fills in node and couple counts for every saved version, using the same rule as save_version. */
export function backfillVersionCounts(): void {
  const rows = query<{ id: number; canvas_data: string }>("SELECT id, canvas_data FROM pedigree_versions");
  for (const row of rows) {
    const { nodes, couples } = countNodesAndCouples(row.canvas_data);
    exec("UPDATE pedigree_versions SET nodes_count = ?, couple_count = ? WHERE id = ?", [nodes, couples, row.id]);
  }
}

// Version 7 (007_profile_key_fallback) exists only in the desktop app, so this list skips it.
// Version numbers must stay the same as the desktop numbers, because both builds record applied versions in the same _migrations table.
export const MIGRATIONS: MigrationStep[] = [
  [1, "001_initial", MIGRATION_001],
  [2, "002_clinical_annotations", MIGRATION_002],
  [3, "003_drop_deprecated_columns", MIGRATION_003],
  [4, "004_share_log", MIGRATION_004],
  [5, "005_share_links", MIGRATION_005],
  [6, "006_denormalize_version_counts", MIGRATION_006],
  [8, "008_backfill_version_counts", MIGRATION_008, backfillVersionCounts],
];
