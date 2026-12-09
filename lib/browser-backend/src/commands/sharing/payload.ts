/** Checks the format of a share payload and decrypts it, with the link's key or a profile's private key. */

import { queryOne } from "../../db/sql";
import { listProfilePrivateKeys } from "../../crypto-store/profile-keys";
import type { ProfilePrivateKeyList } from "../../crypto-store/profile-keys";

const SHARE_KEY_READ_PREFIX = "Could not read your profile keys to open this share: ";
const WRONG_KEY_MESSAGE = "Could not decrypt this share: the key is wrong or missing.";
/** Shown when a share's text cannot be read at all. Same text as the desktop build (share_link.rs). */
export const DAMAGED_SHARE_MESSAGE = "This share link is damaged or incomplete. Ask the sender for a new link.";

/** Thrown when a share's text cannot be read at all: not JSON, missing fields, or bad base64. */
export class DamagedShareError extends Error {
  constructor() {
    super(DAMAGED_SHARE_MESSAGE);
    this.name = "DamagedShareError";
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Parses JSON text. Returns undefined instead of throwing when the text is not JSON. */
function parseJsonOrUndefined(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** True for a non-empty base64 or base64url string, the form the share fields use. */
function isBase64Field(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[A-Za-z0-9+/_-]+={0,2}$/.test(value) &&
    value.replace(/=+$/, "").length % 4 !== 1
  );
}

/** True when the text is a sealed box: standard base64 of a version 2 JSON envelope with all its fields. */
function isSealedBox(raw: string): boolean {
  if (raw === "" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(raw)) return false;
  const envelope = parseJsonOrUndefined(atob(raw));
  if (!isRecord(envelope)) return false;
  return (
    envelope.v === 2 &&
    isBase64Field(envelope.ephemeral_pk) &&
    isBase64Field(envelope.nonce) &&
    isBase64Field(envelope.ciphertext)
  );
}

/**
 * Returns the symmetric envelope (a link that carries its key in the fragment), or null when the
 * text is a sealed box. Throws the damaged-share error when the text is neither, or a field is broken.
 */
function readShareEnvelope(raw: string): { nonce: string; ciphertext: string } | null {
  const parsed = parseJsonOrUndefined(raw);
  if (isRecord(parsed) && parsed.v === "symmetric-gcm") {
    if (!isBase64Field(parsed.nonce) || !isBase64Field(parsed.ciphertext)) throw new DamagedShareError();
    return { nonce: parsed.nonce, ciphertext: parsed.ciphertext };
  }
  if (isSealedBox(raw)) return null;
  throw new DamagedShareError();
}

/**
 * Decrypts a share payload. Throws a clear error when the key is missing or wrong,
 * and never returns the encrypted payload as if it were plain data.
 */
export async function decryptSharedRaw(raw: string, symKeyBase64url?: string): Promise<string> {
  const envelope = readShareEnvelope(raw);
  if (envelope) {
    if (!symKeyBase64url) throw new Error(WRONG_KEY_MESSAGE);
    const { decryptAesGcm, base64urlToBytes } = await import("@workspace/crypto");
    try {
      return await decryptAesGcm(envelope.ciphertext, envelope.nonce, base64urlToBytes(symKeyBase64url));
    } catch {
      throw new Error(WRONG_KEY_MESSAGE);
    }
  }

  const { sodiumOpenSealedBox } = await import("@workspace/crypto");
  let keyList: ProfilePrivateKeyList;
  try {
    keyList = await listProfilePrivateKeys();
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`${SHARE_KEY_READ_PREFIX}${detail}`);
  }
  for (const { privateKey } of keyList.keys) {
    try {
      return await sodiumOpenSealedBox(raw, privateKey);
    } catch {
      // This profile's key does not open the share. Try the next profile key.
    }
  }
  if (keyList.unreadableProfileIds.length === 0) throw new Error(WRONG_KEY_MESSAGE);
  // One of the keys we could not read may be the one for this share. Name its profile.
  const names = keyList.unreadableProfileIds.map(
    (id) => queryOne<{ display_name: string }>("SELECT display_name FROM local_profiles WHERE id = ?", [id])?.display_name ?? id
  );
  throw new Error(
    `${WRONG_KEY_MESSAGE} Could not read the private key of ${names.join(", ")}. This share may be for that profile.`
  );
}
