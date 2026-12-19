import { decryptAesGcm, deriveKeyFromPassphrase, encryptAesGcm, base64urlToBytes } from "@workspace/crypto";
import { z } from "zod";

/**
 * A .ppro file locked with a password. The password is turned into a key with
 * PBKDF2 (a deliberately slow calculation, so guessing passwords takes long), and
 * the whole file is encrypted with that key. Full backups use the same method.
 */
const FORMAT = "ppro-protected-file-v1";
const KDF = "PBKDF2-HMAC-SHA512";
const ITERATIONS = 256_000;

export const MIN_PASSWORD_LENGTH = 12;

const protectedFileSchema = z.object({
  v: z.literal(FORMAT),
  kdf: z.literal(KDF),
  // Fixed, so a prepared file can neither freeze the app nor weaken the protection.
  iterations: z.literal(ITERATIONS),
  salt: z.string().min(1),
  nonce: z.string().min(1),
  ciphertext: z.string().min(1),
});

/** Gives the same text for the same password, whichever keyboard or system it was typed on. */
export function normalizePassword(password: string): string {
  return password.normalize("NFKC").trim();
}

async function passwordKey(password: string, salt?: string) {
  const derived = await deriveKeyFromPassphrase(normalizePassword(password), salt, ITERATIONS);
  return { key: base64urlToBytes(derived.derivedKey), salt: derived.salt };
}

export async function protectPpro(pproJson: string, password: string): Promise<string> {
  const { key, salt } = await passwordKey(password);
  const { ciphertext, nonce } = await encryptAesGcm(pproJson, key);
  return JSON.stringify({ v: FORMAT, kdf: KDF, iterations: ITERATIONS, salt, nonce, ciphertext });
}

export function isProtectedPpro(parsed: unknown): boolean {
  return (parsed as { v?: unknown } | null)?.v === FORMAT;
}

export async function unlockPpro(parsed: unknown, password: string): Promise<string> {
  const file = protectedFileSchema.safeParse(parsed);
  if (!file.success) {
    throw new Error("This protected file is damaged, or a newer version of Pedigree PRO made it.");
  }
  const { key } = await passwordKey(password, file.data.salt);
  return decryptAesGcm(file.data.ciphertext, file.data.nonce, key).catch(() => {
    throw new Error("This password does not open this file. Check it and try again.");
  });
}
