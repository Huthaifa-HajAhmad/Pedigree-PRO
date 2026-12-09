import { describe, it, expect } from "vitest";
import { decodeBackupPayload } from "../../../../lib/browser-backend/src/commands/backupPayload";
import { bytesToBase64 } from "../../../../lib/browser-backend/src/commands/sharing/encoding";
import { deriveKeyFromPassphrase, encryptDbBlob } from "../../../../lib/browser-backend/src/crypto-store/db-key";

const SQLITE_HEADER = "SQLite format 3\0";
const FALLBACK_PREFIX = "Invalid backup file: failed to decrypt backup payload. ";

/** A passphrase backup (v2) of the given bytes. A low iteration count keeps the test fast. */
async function encryptedV2Backup(bytes: Uint8Array, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const iterations = 1_000;
  const key = await deriveKeyFromPassphrase(passphrase, salt, iterations);
  const { ciphertext, iv } = await encryptDbBlob(bytes, key);
  return JSON.stringify({
    v: "ppro-encrypted-backup-v2",
    kdf: "PBKDF2-HMAC-SHA512",
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
  });
}

describe("decodeBackupPayload", () => {
  it("returns the database bytes of a passphrase backup", async () => {
    const backup = await encryptedV2Backup(new TextEncoder().encode(`${SQLITE_HEADER}database pages`), "a passphrase");

    const bytes = await decodeBackupPayload(backup, "a passphrase");

    expect(new TextDecoder().decode(bytes)).toBe(`${SQLITE_HEADER}database pages`);
  });

  it("accepts a raw SQLite file that was saved without encryption", async () => {
    const backup = btoa(`${SQLITE_HEADER}rest of the page data`);

    const bytes = await decodeBackupPayload(backup);

    expect(new TextDecoder().decode(bytes)).toBe(`${SQLITE_HEADER}rest of the page data`);
  });

  it("rejects a raw file that does not start with the SQLite header", async () => {
    await expect(decodeBackupPayload(btoa("this is not a database file at all"))).rejects.toThrow(
      new RegExp(`^${FALLBACK_PREFIX}`),
    );
  });

  it("rejects a v2 backup opened with the wrong passphrase", async () => {
    const backup = await encryptedV2Backup(new Uint8Array(32), "right passphrase");

    await expect(decodeBackupPayload(backup, "wrong passphrase")).rejects.toThrow(new RegExp(`^${FALLBACK_PREFIX}`));
  });

});

describe("decodeBackupPayload — rejected payloads", () => {
  it("explains a v2 backup that has no salt", async () => {
    const backup = JSON.stringify({ v: "ppro-encrypted-backup-v2", ciphertext: "AA==", iv: "AA==" });

    await expect(decodeBackupPayload(backup, "a passphrase")).rejects.toThrow(
      `${FALLBACK_PREFIX}Invalid v2 backup: missing PBKDF2 salt`,
    );
  });

  it("asks for a passphrase when a v2 backup is opened with a blank one", async () => {
    const backup = JSON.stringify({ v: "ppro-encrypted-backup-v2", salt: "AA==", ciphertext: "AA==", iv: "AA==" });

    await expect(decodeBackupPayload(backup, "   ")).rejects.toThrow(
      `${FALLBACK_PREFIX}Passphrase required to restore this encrypted backup`,
    );
  });

  it("reports a JSON payload that is not a known backup format", async () => {
    await expect(decodeBackupPayload(JSON.stringify({ hello: "world" }))).rejects.toThrow(
      `${FALLBACK_PREFIX}Unknown backup payload format`,
    );
  });
});
