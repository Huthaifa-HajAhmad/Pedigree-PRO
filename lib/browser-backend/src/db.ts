/**
 * Pedigree PRO — Browser Backend Database Engine
 *
 * sql.js WASM SQLite with IndexedDB persistence.
 * Database is encrypted at rest using AES-256-GCM via Web Crypto API.
 * Migrations reuse the same SQL files as the Rust backend.
 */

import { get, set, createStore } from "idb-keyval";
import initSqlJs, { type SqlJsDatabase, type SqlJsDatabaseConstructor } from "sql.js";
import { getOrCreateDbKey, encryptDbBlob, decryptDbBlob } from "./crypto-store";
import { MIGRATIONS } from "./migrations.generated";

declare const __SQLJS_WASM_VERSION__: string | undefined;

const DB_STORE = createStore("pedigree-pro-db", "database");
const DB_KEY = "sqlcipher-data";

// In-memory database instance (sql.js Database type)
let db: SqlJsDatabase | null = null;
let dbCtor: SqlJsDatabaseConstructor | null = null;
let dbKey: CryptoKey | null = null;
let autoSaveInterval: ReturnType<typeof setInterval> | null = null;
let dirty = false;
/**
 * Monotonic counter bumped on every mutation. `saveDb` snapshots it before
 * serializing so it can tell whether the database changed while the export /
 * encrypt / write sequence was in flight.
 */
let revision = 0;
let saveChain: Promise<void> = Promise.resolve();
let initPromise: Promise<void> | null = null;
let deviceIdCache: string | null = null;
let txDepth = 0;
let txHasWrite = false;

export function getCachedDeviceId(): string {
  return deviceIdCache ?? "browser-device";
}

/**
 * Initializes the sql.js database.
 * 1. Loads sql.js WASM
 * 2. Attempts to restore from IndexedDB (decrypting if present)
 * 3. Runs migrations if new database
 * 4. Sets up auto-save to IndexedDB on window unload
 */
export async function initDb(): Promise<void> {
  if (db) return; // Already initialized
  if (initPromise) return initPromise; // Coalesce concurrent callers

  initPromise = (async () => {
    try {
      const proc = (
        globalThis as unknown as { process?: { versions?: { node?: string }; env?: Record<string, string> } }
      ).process;
      const isNodeOrTest =
        typeof proc !== "undefined" && (proc.versions?.node != null || proc.env?.NODE_ENV === "test");
      const useBrowserWasmUrl = !isNodeOrTest && typeof window !== "undefined";
      const wasmVer = typeof __SQLJS_WASM_VERSION__ !== "undefined" ? __SQLJS_WASM_VERSION__ : "1.17.0";
      const SQL = await new Promise<Awaited<ReturnType<typeof initSqlJs>>>((resolve, reject) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new Error("Timed out loading sql.js WASM runtime."));
        }, 15_000);

        initSqlJs({
          ...(useBrowserWasmUrl
            ? {
                locateFile: (file: string) =>
                  file.includes("sql-wasm") ? `/sql-wasm-browser.wasm?v=${wasmVer}` : `/${file}`,
              }
            : {}),
          onAbort: (reason) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(reason instanceof Error ? reason : new Error(`sql.js WASM aborted: ${String(reason)}`));
          },
        }).then(
          (loaded) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve(loaded);
          },
          (err) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            reject(err);
          },
        );
      });

      dbCtor = SQL.Database;

      // Check whether an encrypted database already exists before resolving the key so a
      // missing or corrupted key record is never silently replaced over existing clinical data.
      const stored = await get<{ ciphertext: Uint8Array; iv: Uint8Array } | null>(DB_KEY, DB_STORE);
      dbKey = await getOrCreateDbKey(undefined, { allowCreate: !stored });

      let storedDeviceId = await get<string>("device_id", DB_STORE);
      if (!storedDeviceId) {
        storedDeviceId = crypto.randomUUID();
        await set("device_id", storedDeviceId, DB_STORE);
      }
      deviceIdCache = storedDeviceId;

      if (stored) {
        const decrypted = await decryptDbBlob(stored.ciphertext, stored.iv, dbKey);
        db = new SQL.Database(decrypted);
      } else {
        db = new SQL.Database();
      }

      // Enable foreign key enforcement (matches Rust backend)
      exec("PRAGMA foreign_keys = ON;");

      // Run migrations
      await runMigrations();

      // Auto-save on page unload (synchronous best-effort via navigator.sendBeacon)
      window.addEventListener("beforeunload", handleBeforeUnload);

      // Also use visibilitychange for mobile/tab switching
      document.addEventListener("visibilitychange", handleVisibilityChange);

      // Periodic idle save (every 5 seconds) to catch changes if debounce did not fire
      autoSaveInterval = setInterval(() => {
        saveIfDirty().catch((e) => console.error("[autoSave] Error persisting database:", e));
      }, 5_000);
    } finally {
      initPromise = null; // Allow retry on next call
    }
  })();

  return initPromise;
}

let debounceSaveTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Schedules a debounced save operation to minimize main-thread serialization.
 */
export function debounceSave(delayMs = 500): void {
  if (debounceSaveTimeout !== null) {
    clearTimeout(debounceSaveTimeout);
  }
  debounceSaveTimeout = setTimeout(() => {
    debounceSaveTimeout = null;
    saveIfDirty().catch((e) => console.error("[debounceSave] Auto-save error:", e));
  }, delayMs);
}

/**
 * Marks the database as having unsaved changes.
 * Called internally by exec() to track mutation operations.
 */
export function markDirty(): void {
  dirty = true;
  revision += 1;
  debounceSave(500);
}

/**
 * Best-effort save on beforeunload.
 * beforeunload cannot await async operations, so we fire saveDb()
 * and rely on the periodic auto-save as the primary durability mechanism.
 */
function handleBeforeUnload(): void {
  if (!db || !dbKey || !dirty) return;
  saveDb().catch(() => {
    /* best effort */
  });
}

/**
 * Save on visibility change (mobile/tab switch) where async saves are more reliable.
 */
function handleVisibilityChange(): void {
  if (document.visibilityState === "hidden" && dirty && db && dbKey) {
    saveDb().catch(() => {
      /* best effort */
    });
  }
}

/**
 * Saves the database only if there are unsaved changes.
 */
async function saveIfDirty(): Promise<void> {
  if (dirty) {
    await saveDb();
  }
}

/**
 * Stops the periodic auto-save timer and removes event listeners (cleanup).
 */
export function stopAutoSave(): void {
  if (autoSaveInterval !== null) {
    clearInterval(autoSaveInterval);
    autoSaveInterval = null;
  }
  if (debounceSaveTimeout !== null) {
    clearTimeout(debounceSaveTimeout);
    debounceSaveTimeout = null;
  }
  if (typeof window !== "undefined") {
    window.removeEventListener("beforeunload", handleBeforeUnload);
  }
  if (typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  }
}

/**
 * Closes and wipes the in-memory SQLite database, encrypted IndexedDB stores,
 * and `ppro*` localStorage keys in browser mode.
 */
export async function wipeBrowserDatabase(): Promise<void> {
  stopAutoSave();
  await saveChain.catch(() => {});

  dirty = false;
  revision = 0;
  deviceIdCache = null;
  initPromise = null;
  dbKey = null;
  dbCtor = null;

  if (db) {
    try {
      db.close();
    } catch {
      /* ignore close failures on wipe */
    }
    db = null;
  }

  if (typeof localStorage !== "undefined") {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("ppro") || key.startsWith("pedigree-pro"))) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch {
      /* storage unavailable */
    }
  }

  if (typeof indexedDB !== "undefined" && typeof indexedDB.open === "function") {
    const { clear, createStore } = await import("idb-keyval");
    await clear(DB_STORE).catch(() => {});
    await clear(createStore("pedigree_pro", "safety_backups")).catch(() => {});
    const { clearKeyStoreForTesting } = await import("./crypto-store");
    await clearKeyStoreForTesting().catch(() => {});
  }
}

/**
 * Exports the current database as a Uint8Array.
 */
export async function exportDb(): Promise<Uint8Array> {
  if (!db) throw new Error("Database not initialized");
  return new Uint8Array(db.export());
}

/**
 * Imports a database from a Uint8Array, replacing the current one.
 *
 * The replacement is constructed and validated *before* the live connection is
 * touched, so a corrupt or unrelated SQLite file cannot leave the app without a
 * working database. On failure the previous connection is restored untouched.
 */
export async function importDb(data: Uint8Array): Promise<void> {
  if (!db || !dbCtor) throw new Error("Database not initialized");

  let candidate: SqlJsDatabase;
  try {
    candidate = new dbCtor(data);
  } catch (e) {
    throw new Error(`Invalid database file: ${e instanceof Error ? e.message : String(e)}`);
  }

  try {
    validateDatabase(candidate);
  } catch (e) {
    candidate.close();
    throw e;
  }

  const previous = db;
  db = candidate;
  try {
    // sql.js resets PRAGMA state for a freshly opened database.
    exec("PRAGMA foreign_keys = ON;");
    await runMigrations();
    dirty = true;
    revision += 1;
    await saveDb();
  } catch (e) {
    db = previous;
    candidate.close();
    // Force a re-save of the pre-import database on the next tick so the
    // in-memory state and the persisted blob cannot drift apart.
    dirty = true;
    revision += 1;
    debounceSave(0);
    throw new Error(`Database import failed: ${e instanceof Error ? e.message : String(e)}`);
  }

  // Only dispose the old connection once the replacement is live and persisted.
  try {
    previous.close();
  } catch {
    /* non-fatal: the old handle is unreachable either way */
  }
}

/** Tables every Pedigree PRO database must contain after migrations. */
const REQUIRED_TABLES = ["patients", "pedigrees", "pedigree_versions", "activity_log", "local_profiles"];

/**
 * Rejects a candidate database that is corrupt or is not a Pedigree PRO
 * database. Throws; the caller closes the candidate.
 */
function validateDatabase(candidate: SqlJsDatabase): void {
  const check = candidate.exec("PRAGMA quick_check");
  const checkResult = check?.[0]?.values?.[0]?.[0];
  if (checkResult !== "ok") {
    throw new Error(`Database integrity check failed (${String(checkResult)}). The file is corrupt.`);
  }

  const tableRows = candidate.exec("SELECT name FROM sqlite_master WHERE type = 'table'");
  const tableNames = new Set<string>((tableRows?.[0]?.values ?? []).map((row: unknown[]) => String(row[0])));
  const missing = REQUIRED_TABLES.filter((t) => !tableNames.has(t));
  if (missing.length > 0) {
    throw new Error(`Not a Pedigree PRO database: missing table(s) ${missing.join(", ")}.`);
  }
}

/**
 * Saves the current database state to IndexedDB, encrypted.
 *
 * Uses a serialized promise chain and avoids re-serializing unchanged databases.
 * The returned promise rejects when the write fails so callers can surface the
 * error; the internal chain still recovers so later saves are not poisoned.
 */
export async function saveDb(): Promise<void> {
  if (!db || !dbKey) return;
  const run = saveChain.then(async () => {
    if (!dirty) return;
    const revisionAtStart = revision;
    const data = db!.export();
    const { ciphertext, iv } = await encryptDbBlob(data, dbKey!);
    await set(DB_KEY, { ciphertext, iv }, DB_STORE);
    // Only clear the dirty flag when nothing changed while we were exporting,
    // encrypting and writing. Otherwise a mutation made in that window would be
    // marked as persisted and silently lost on the next load.
    if (revision === revisionAtStart) dirty = false;
  });
  saveChain = run.then(
    () => undefined,
    (e) => {
      console.error("[saveDb] Error persisting database:", e);
    },
  );
  return run;
}

/**
 * Executes a SQL statement that does not return rows (INSERT, UPDATE, DELETE).
 */
export function exec(sql: string, params?: unknown[]): void {
  if (!db) throw new Error("Database not initialized");
  if (params && params.length > 0) {
    const stmt = db.prepare(sql);
    stmt.run(params);
    stmt.free();
  } else {
    db.run(sql);
  }
  dirty = true;
  revision += 1;
  if (txDepth > 0) {
    txHasWrite = true;
  } else {
    debounceSave(500);
  }
}

/**
 * Runs a synchronous database operation inside a SQLite transaction (using
 * SAVEPOINT for nested calls) and defers IndexedDB persistence until the outermost
 * transaction commits.
 */
export function withTransaction<T>(fn: () => T): T {
  if (!db) throw new Error("Database not initialized");
  const depth = txDepth;
  const savepoint = `ppro_sp_${depth}`;
  if (depth === 0) {
    db.run("BEGIN;");
  } else {
    db.run(`SAVEPOINT ${savepoint};`);
  }
  txDepth += 1;
  try {
    const result = fn();
    if (depth === 0) {
      db.run("COMMIT;");
      if (txHasWrite) {
        txHasWrite = false;
        debounceSave(500);
      }
    } else {
      db.run(`RELEASE SAVEPOINT ${savepoint};`);
    }
    return result;
  } catch (err) {
    try {
      if (depth === 0) {
        db.run("ROLLBACK;");
        txHasWrite = false;
      } else {
        db.run(`ROLLBACK TO SAVEPOINT ${savepoint};`);
        db.run(`RELEASE SAVEPOINT ${savepoint};`);
      }
    } catch {
      if (depth === 0) txHasWrite = false;
    }
    throw err;
  } finally {
    txDepth = depth;
  }
}

/**
 * Executes a SQL query and returns rows as objects.
 */
export function query<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[] {
  if (!db) throw new Error("Database not initialized");
  const stmt = db.prepare(sql);
  if (params && params.length > 0) {
    stmt.bind(params);
  }
  const results: T[] = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return results;
}

/**
 * Executes a SQL query and returns the first row, or null.
 */
export function queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | null {
  const rows = query<T>(sql, params);
  return rows.length > 0 ? rows[0]! : null;
}

/**
 * Gets the last inserted row ID.
 */
export function lastInsertRowId(): number {
  if (!db) throw new Error("Database not initialized");
  const result = query<{ lastId: number }>("SELECT last_insert_rowid() as lastId");
  return result[0]?.lastId ?? 0;
}

/**
 * Runs the migration SQL files.
 * Reuses the same migrations as the Rust backend.
 */
async function runMigrations(): Promise<void> {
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

  for (const [version, name, sql] of MIGRATIONS) {
    if (appliedSet.has(version)) continue;
    exec(sql);
    exec("INSERT INTO _migrations (version, name) VALUES (?, ?)", [version, name]);
  }
}

export {
  MIGRATION_001,
  MIGRATION_002,
  MIGRATION_003,
  MIGRATION_004,
  MIGRATION_005,
  MIGRATION_006,
  MIGRATION_007,
  MIGRATIONS,
} from "./migrations.generated";
