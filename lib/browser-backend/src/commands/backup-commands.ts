import { decodeBackupPayload } from "./backupPayload";
import { saveSafetySnapshot } from "./safety-snapshots";

export async function backup_database(args?: { passphrase?: string }): Promise<string> {
  const { exportDb } = await import("../db/blob");
  const { getOrCreateDbKey, encryptDbBlob, deriveKeyFromPassphrase } = await import("../crypto-store/db-key");
  const { bytesToBase64 } = await import("./sharing/encoding");
  const data = await exportDb();

  if (args?.passphrase && args.passphrase.trim().length > 0) {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const iterations = 256_000;
    const key = await deriveKeyFromPassphrase(args.passphrase.trim(), salt, iterations);
    const { ciphertext, iv } = await encryptDbBlob(data, key);

    return JSON.stringify({
      v: "ppro-encrypted-backup-v2",
      kdf: "PBKDF2-HMAC-SHA512",
      iterations,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(ciphertext),
      created_at: new Date().toISOString(),
    });
  }

  // Device-local backup using device key
  const key = await getOrCreateDbKey();
  const { ciphertext, iv } = await encryptDbBlob(data, key);

  return JSON.stringify({
    v: "ppro-encrypted-backup-v1",
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
    created_at: new Date().toISOString(),
  });
}

export async function restore_database(args: { backup_data: string; passphrase?: string }): Promise<void> {
  const dbBytes = await decodeBackupPayload(args.backup_data, args.passphrase);

  const { importDb } = await import("../db/blob");
  await saveSafetySnapshot();
  await importDb(dbBytes);
}

/**
 * Browser storage keeps the database key in IndexedDB, never in a plain file, so
 * the desktop key-file fallback never applies here.
 */
export function get_key_storage_fallback(): boolean {
  return false;
}
