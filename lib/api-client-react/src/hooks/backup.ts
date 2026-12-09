/** React Query hooks for database backup, restore, key rotation and key storage status. */

import { useQuery, useMutation } from "@tanstack/react-query";
import { apiCall } from "../adapter";
import { backupDatabase, restoreDatabase, rotateEncryptionKey } from "../backend-client/backup";

export function useBackupDatabase() {
  return useMutation({
    mutationFn: () => backupDatabase(),
  });
}

export function useRestoreDatabase() {
  return useMutation({
    mutationFn: (backupPath: string) => restoreDatabase(backupPath),
  });
}

export function useRotateKey() {
  return useMutation({
    mutationFn: () => rotateEncryptionKey(),
  });
}

/**
 * True when the desktop database key is kept in a plain file because the OS
 * keychain could not hold it. Browser mode always reports false.
 */
export function useKeyStorageFallback() {
  return useQuery({
    queryKey: ["key-storage-fallback"],
    queryFn: () => apiCall<boolean>("get_key_storage_fallback"),
  });
}
