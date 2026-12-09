/** Opens the browser database at startup, starts background saving, and stops it on shutdown. */

import initSqlJs from "sql.js";
import { get, set } from "idb-keyval";
import { getOrCreateDbKey, decryptDbBlob } from "../crypto-store/db-key";
import { finishDbKeyRotation } from "../key-rotation";
import { rewriteStoredDatabase } from "./key-rewrite";
import { runMigrations } from "./migrations";
import { cancelPendingSave, saveDb, saveIfDirty } from "./persistence";
import { exec } from "./sql";
import { DB_KEY, DB_STORE, dbState } from "./state";

type SqlJs = Awaited<ReturnType<typeof initSqlJs>>;

let autoSaveInterval: ReturnType<typeof setInterval> | null = null;
let initPromise: Promise<void> | null = null;
let deviceIdCache: string | null = null;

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
  if (dbState.connection) return; // Already initialized
  if (initPromise) return initPromise; // Coalesce concurrent callers

  initPromise = (async () => {
    try {
      const SQL = await loadSqlJs();

      // A key rotation cut short by a crash or a closed tab is finished before the key is read.
      await finishDbKeyRotation(rewriteStoredDatabase);
      const key = await getOrCreateDbKey();
      dbState.key = key;
      deviceIdCache = await loadDeviceId();
      dbState.connection = await openStoredDatabase(SQL, key);

      // Enable foreign key enforcement (matches Rust backend)
      exec("PRAGMA foreign_keys = ON;");

      // Run migrations
      await runMigrations();

      startAutoSave();
    } finally {
      initPromise = null; // Allow retry on next call
    }
  })();

  return initPromise;
}

/** Stops the periodic auto-save timer and removes event listeners (cleanup). */
export function stopAutoSave(): void {
  if (autoSaveInterval !== null) {
    clearInterval(autoSaveInterval);
    autoSaveInterval = null;
  }
  cancelPendingSave();
  window.removeEventListener("beforeunload", handleBeforeUnload);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
}

/** Loads the sql.js WebAssembly module. In the browser the .wasm file is served from the site root. */
export async function loadSqlJs(): Promise<SqlJs> {
  const proc = (globalThis as unknown as { process?: { versions?: { node?: string }; env?: Record<string, string> } }).process;
  const isNodeOrTest = typeof proc !== "undefined" && (proc.versions?.node != null || proc.env?.NODE_ENV === "test");
  return initSqlJs(
    !isNodeOrTest && typeof window !== "undefined"
      ? {
          locateFile: (file: string) => {
            return file.includes("sql-wasm") ? "/sql-wasm-browser.wasm" : `/${file}`;
          },
        }
      : undefined
  );
}

/** Reads this browser's device id, creating and saving one the first time. */
async function loadDeviceId(): Promise<string> {
  let storedDeviceId = await get<string>("device_id", DB_STORE);
  if (!storedDeviceId) {
    storedDeviceId = crypto.randomUUID();
    await set("device_id", storedDeviceId, DB_STORE);
  }
  return storedDeviceId;
}

/** Opens the saved database, or a new empty one when nothing was saved yet. */
async function openStoredDatabase(SQL: SqlJs, key: CryptoKey) {
  const stored = await get<{ ciphertext: Uint8Array; iv: Uint8Array } | null>(DB_KEY, DB_STORE);
  if (!stored) return new SQL.Database();
  const decrypted = await decryptDbBlob(stored.ciphertext, stored.iv, key);
  return new SQL.Database(decrypted);
}

/** Starts the background saves: on page unload, when the tab is hidden, and every 5 seconds. */
function startAutoSave(): void {
  // Auto-save on page unload (synchronous best-effort via navigator.sendBeacon)
  window.addEventListener("beforeunload", handleBeforeUnload);

  // Also use visibilitychange for mobile/tab switching
  document.addEventListener("visibilitychange", handleVisibilityChange);

  // Periodic idle save (every 5 seconds) to catch changes if debounce did not fire
  autoSaveInterval = setInterval(() => {
    saveIfDirty().catch((e) => console.error("[autoSave] Error persisting database:", e));
  }, 5_000);
}

/**
 * Best-effort save on beforeunload.
 * beforeunload cannot await async operations, so we fire saveDb()
 * and rely on the periodic auto-save as the primary durability mechanism.
 */
function handleBeforeUnload(): void {
  if (!dbState.connection || !dbState.key || !dbState.dirty) return;
  saveDb().catch(() => { /* best effort */ });
}

/**
 * Save on visibility change (mobile/tab switch) where async saves are more reliable.
 */
function handleVisibilityChange(): void {
  if (document.visibilityState === "hidden" && dbState.dirty && dbState.connection && dbState.key) {
    saveDb().catch(() => { /* best effort */ });
  }
}
