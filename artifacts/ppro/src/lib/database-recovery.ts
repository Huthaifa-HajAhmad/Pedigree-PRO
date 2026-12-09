/**
 * Recovery for a database that does not open. In the browser, this is a stored key that cannot be
 * read. On the desktop, the app could not open its database file at startup.
 */

import { apiCall } from "@workspace/api-client-react";
import type { StartupError } from "@workspace/browser-backend";

/** The error name that lib/browser-backend/src/crypto-store/db-key.ts gives this failure. */
const UNREADABLE_KEY_ERROR_NAME = "DatabaseKeyUnreadableError";

/** True when the startup error is the stored key failing to open the database. */
export function isUnreadableKeyError(error: Error | null): boolean {
  return error?.name === UNREADABLE_KEY_ERROR_NAME;
}

/** Restores a backup under a new key. Resolves only after the restored database is stored and checked. */
export async function restoreFromBackupWithNewKey(backupData: string, passphrase: string): Promise<void> {
  const { restoreBackupWithNewKey } = await import("@workspace/browser-backend");
  await restoreBackupWithNewKey(backupData, passphrase);
}

/** Why the desktop database did not open, or null when it is open. The browser always gives null. */
export function loadStartupError(): Promise<StartupError | null> {
  return apiCall<StartupError | null>("get_startup_error");
}

/** Opens the existing desktop database again. Rejects with the reason while it is still unreadable. */
export async function retryDatabaseOpen(): Promise<void> {
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("retry_database_open");
}

/** Starts the desktop app with an empty database. The old database file is moved aside, not deleted. */
export async function startOverDatabase(): Promise<void> {
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("start_over_database");
}
