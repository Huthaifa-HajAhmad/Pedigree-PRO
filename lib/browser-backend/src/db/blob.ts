/** Exports the whole database as one blob, and replaces it with an imported blob after checking that it is valid. */

import { runMigrations } from "./migrations";
import { debounceSave, saveDb } from "./persistence";
import { exec } from "./sql";
import { dbState } from "./state";

/**
 * Exports the current database as a Uint8Array.
 */
export async function exportDb(): Promise<Uint8Array> {
  if (!dbState.connection) throw new Error("Database not initialized");
  return new Uint8Array(dbState.connection.export());
}

/**
 * Imports a database from a Uint8Array, replacing the current one.
 *
 * The replacement is constructed and validated *before* the live connection is
 * touched, so a corrupt or unrelated SQLite file cannot leave the app without a
 * working database. On failure the previous connection is restored untouched.
 */
export async function importDb(data: Uint8Array): Promise<void> {
  if (!dbState.connection) throw new Error("Database not initialized");
  const previous = dbState.connection;
  const candidate = openValidCandidate(previous.constructor, data);

  dbState.connection = candidate;
  try {
    // sql.js resets PRAGMA state for a freshly opened database.
    exec("PRAGMA foreign_keys = ON;");
    await runMigrations();
    dbState.dirty = true;
    dbState.revision += 1;
    await saveDb();
  } catch (e) {
    dbState.connection = previous;
    candidate.close();
    // Force a re-save of the pre-import database on the next tick so the
    // in-memory state and the persisted blob cannot drift apart.
    dbState.dirty = true;
    dbState.revision += 1;
    debounceSave(0);
    throw new Error(
      `Database import failed: ${e instanceof Error ? e.message : String(e)}`
    );
  }

  // Only dispose the old connection once the replacement is live and persisted.
  try {
    previous.close();
  } catch {
    /* non-fatal: the old handle is unreachable either way */
  }
}

/** Tables every Pedigree PRO database must contain after migrations. */
const REQUIRED_TABLES = [
  "patients",
  "pedigrees",
  "pedigree_versions",
  "activity_log",
  "local_profiles",
];

/**
 * Opens `data` with the same database class as the live connection, and checks that it
 * is a valid Pedigree PRO database. Throws when it is not, after closing the candidate.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function openValidCandidate(DbCtor: any, data: Uint8Array): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let candidate: any;
  try {
    candidate = new DbCtor(data);
  } catch (e) {
    throw new Error(
      `Invalid database file: ${e instanceof Error ? e.message : String(e)}`
    );
  }

  try {
    validateDatabase(candidate);
  } catch (e) {
    candidate.close();
    throw e;
  }
  return candidate;
}

/**
 * Rejects a candidate database that is corrupt or is not a Pedigree PRO
 * database. Throws; the caller closes the candidate.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateDatabase(candidate: any): void {
  const check = candidate.exec("PRAGMA quick_check");
  const checkResult = check?.[0]?.values?.[0]?.[0];
  if (checkResult !== "ok") {
    throw new Error(
      `Database integrity check failed (${String(checkResult)}). The file is corrupt.`
    );
  }

  const tableRows = candidate.exec(
    "SELECT name FROM sqlite_master WHERE type = 'table'"
  );
  const tableNames = new Set<string>(
    (tableRows?.[0]?.values ?? []).map((row: unknown[]) => String(row[0]))
  );
  const missing = REQUIRED_TABLES.filter((t) => !tableNames.has(t));
  if (missing.length > 0) {
    throw new Error(
      `Not a Pedigree PRO database: missing table(s) ${missing.join(", ")}.`
    );
  }
}
