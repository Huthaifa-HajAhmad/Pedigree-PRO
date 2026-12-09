/** Saves the browser database to IndexedDB, encrypted. Owns the save queue, the debounce timer and the unsaved-changes flag. */

import { set } from "idb-keyval";
import { encryptDbBlob } from "../crypto-store/db-key";
import { DB_KEY, DB_STORE, dbState } from "./state";

let debounceSaveTimeout: ReturnType<typeof setTimeout> | null = null;
/** The end of the save queue. A task queued now starts after this promise settles. */
let saveChain: Promise<void> = Promise.resolve();
/**
 * The save that is waiting for the one before it to finish. It has not started,
 * so a call made now can share it.
 */
let queuedSave: Promise<void> | null = null;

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
  dbState.dirty = true;
  dbState.revision += 1;
  debounceSave(500);
}

/**
 * Saves the database only if there are unsaved changes.
 */
export async function saveIfDirty(): Promise<void> {
  if (dbState.dirty) {
    await saveDb();
  }
}

/** Cancels a debounced save that has not started yet. */
export function cancelPendingSave(): void {
  if (debounceSaveTimeout !== null) {
    clearTimeout(debounceSaveTimeout);
    debounceSaveTimeout = null;
  }
}

/**
 * Runs `task` after every task queued before it. A failed task is logged with
 * `failureMessage`, and the queue keeps going, so one failure does not block later saves.
 */
export function enqueueSave<T>(task: () => Promise<T>, failureMessage: string): Promise<T> {
  const run = saveChain.then(task);
  saveChain = run.then(
    () => undefined,
    (e) => {
      console.error(failureMessage, e);
    }
  );
  return run;
}

/**
 * Saves the current database state to IndexedDB, encrypted.
 *
 * Saves run one at a time, and a database with no changes is not written again.
 * A call that arrives while a save is still waiting to start shares that save.
 * The waiting save exports the database only when it starts, so it includes every
 * change made before the call. A burst of calls therefore costs at most one running
 * save plus one waiting save.
 * The returned promise rejects when the write fails so callers can surface the
 * error; the internal chain still recovers so later saves are not poisoned.
 */
export async function saveDb(): Promise<void> {
  if (!dbState.connection || !dbState.key) return;
  if (queuedSave) return queuedSave;
  const run = enqueueSave(async () => {
    queuedSave = null;
    if (!dbState.dirty) return;
    const revisionAtStart = dbState.revision;
    const data = dbState.connection.export();
    const { ciphertext, iv } = await encryptDbBlob(data, dbState.key!);
    await set(DB_KEY, { ciphertext, iv }, DB_STORE);
    // Only clear the dirty flag when nothing changed while we were exporting,
    // encrypting and writing. Otherwise a mutation made in that window would be
    // marked as persisted and silently lost on the next load.
    if (dbState.revision === revisionAtStart) dbState.dirty = false;
  }, "[saveDb] Error persisting database:");
  queuedSave = run;
  return run;
}
