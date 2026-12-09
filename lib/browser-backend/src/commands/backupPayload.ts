/** Turns the text of a backup file back into database bytes. Shared by the normal restore and by browser recovery. */

import { getOrCreateDbKey, decryptDbBlob, deriveKeyFromPassphrase, DatabaseKeyUnreadableError } from "../crypto-store/db-key";
import { base64ToBytes } from "./sharing/encoding";

/** Thrown when an older device-key backup is chosen but this device's original key cannot be read. */
class OlderBackupKeyError extends Error {
  override name = "OlderBackupKeyError";

  constructor() {
    super(
      "This older backup can only be opened with this device's original key, so use a newer passphrase backup instead."
    );
  }
}

/** The encrypted fields shared by the v1 and v2 backup formats. */
interface EncryptedBackupEnvelope {
  ciphertext: string;
  iv: string;
  salt?: string;
  iterations?: unknown;
}

/**
 * Reads a backup payload. Handles the passphrase backup (v2), the device-key backup (v1)
 * and the legacy raw SQLite file. Throws when none of them can be read.
 */
export async function decodeBackupPayload(backupData: string, passphrase?: string): Promise<Uint8Array> {
  try {
    return await decodeEncryptedBackup(backupData, passphrase);
  } catch (err) {
    if (err instanceof OlderBackupKeyError) throw err;
    return decodeRawSqliteFile(backupData, err);
  }
}

async function decodeEncryptedBackup(backupData: string, passphrase?: string): Promise<Uint8Array> {
  const parsed = JSON.parse(backupData);
  if (parsed?.v === "ppro-encrypted-backup-v2" && parsed.ciphertext && parsed.iv) {
    return decryptPassphraseBackup(parsed, passphrase);
  }
  if (parsed?.v === "ppro-encrypted-backup-v1" && parsed.ciphertext && parsed.iv) {
    return decryptDeviceKeyBackup(parsed, passphrase);
  }
  throw new Error("Unknown backup payload format");
}

async function decryptPassphraseBackup(envelope: EncryptedBackupEnvelope, passphrase?: string): Promise<Uint8Array> {
  if (!envelope.salt) {
    throw new Error("Invalid v2 backup: missing PBKDF2 salt");
  }
  if (!passphrase || passphrase.trim().length === 0) {
    throw new Error("Passphrase required to restore this encrypted backup");
  }
  const salt = base64ToBytes(envelope.salt);
  const iterations = typeof envelope.iterations === "number" ? envelope.iterations : 256_000;
  const key = await deriveKeyFromPassphrase(passphrase.trim(), salt, iterations);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  return decryptDbBlob(ciphertext, iv, key);
}

async function decryptDeviceKeyBackup(envelope: EncryptedBackupEnvelope, passphrase?: string): Promise<Uint8Array> {
  const key = await getOrCreateDbKey(passphrase).catch((keyErr: unknown) => {
    throw keyErr instanceof DatabaseKeyUnreadableError ? new OlderBackupKeyError() : keyErr;
  });
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  return decryptDbBlob(ciphertext, iv, key);
}

// Fallback: a legacy unencrypted SQLite binary dump. Errors name the original encrypted-format failure.
function decodeRawSqliteFile(backupData: string, encryptedFormatError: unknown): Uint8Array {
  try {
    const raw = atob(backupData);
    if (raw.length < 16 || !raw.startsWith("SQLite format 3\0")) {
      throw new Error("Invalid backup file");
    }
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
  } catch {
    throw new Error(
      "Invalid backup file: failed to decrypt backup payload. " +
      (encryptedFormatError instanceof Error ? encryptedFormatError.message : "Ensure correct passphrase or backup file.")
    );
  }
}
