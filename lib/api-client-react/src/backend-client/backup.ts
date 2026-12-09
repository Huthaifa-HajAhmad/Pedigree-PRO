/** Database backup, restore, encryption key rotation and the pre-restore safety snapshots. */

import { apiCall, detectApiMode } from "../adapter";

/**
 * Creates a timestamped backup of the encrypted database file.
 * Returns the filesystem path (Tauri) or base64-encoded backup (browser).
 */
export function backupDatabase(passphrase?: string): Promise<string> {
  const mode = detectApiMode();
  if (mode === "browser") {
    return apiCall<string>("backup_database", { passphrase });
  }
  return apiCall<string>("backup_database");
}

/**
 * Restores the database from a backup.
 * @param backupPathOrData Filesystem path (Tauri) or base64-encoded backup data (browser)
 * @param passphrase Optional passphrase for decrypting v2 portable backups
 */
export function restoreDatabase(backupPathOrData: string, passphrase?: string): Promise<void> {
  const mode = detectApiMode();
  if (mode === "browser") {
    return apiCall<void>("restore_database", { backup_data: backupPathOrData, passphrase });
  }
  return apiCall<void>("restore_database", { backup_path: backupPathOrData });
}

/**
 * Rotates the SQLCipher encryption key.
 * Generates a new master secret, re-encrypts the database, and stores the new key.
 */
export function rotateEncryptionKey(): Promise<void> {
  return apiCall<void>("rotate_key");
}

export interface SafetySnapshot {
  id: string;
  created_at: string;
}

/**
 * Retrieves the available pre-restore safety snapshots.
 */
export function getSafetySnapshots(): Promise<SafetySnapshot[]> {
  return apiCall<SafetySnapshot[]>("get_safety_snapshots");
}

/**
 * Restores the database from a designated pre-restore safety snapshot.
 */
export function restoreSafetySnapshot(snapshotId: string): Promise<void> {
  return apiCall<void>("restore_safety_snapshot", { snapshot_id: snapshotId });
}
