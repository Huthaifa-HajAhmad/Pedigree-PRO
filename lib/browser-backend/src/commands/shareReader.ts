/**
 * Opens a share link: fetches the encrypted payload, decrypts it, and reads the
 * pedigree. The browser and the desktop app use the same code and only differ in
 * how they reach the relay and the private keys (`ShareAccess`).
 */
import { base64ToBytes, decompressBytes, fromBase64urlToBase64, isGzipCompressed } from "./shareCodec";
import type { PproExport, SharedPedigreeView } from "./types";

/** The part of a share link after `/share/`, and the part after `#`. */
export interface ShareLinkParts {
  token: string;
  fragment?: string;
}

export interface ShareAccess {
  receive: (token: string) => Promise<{ ciphertext: string }>;
  privateKeys: () => Promise<Array<{ privateKey: string }>>;
}

/** Shown when no key on this device opens the share. Some browsers throw decryption errors with no text. */
const SHARE_LOCKED_MESSAGE =
  "This link is locked for another person, or part of it is missing. Open the complete link, including everything after #, or ask the sender for a new one.";
const SHARE_EXPIRED_MESSAGE = "This link has expired or was revoked. Ask the sender for a new one.";
const SHARE_BUSY_MESSAGE = "The sharing service is busy. Wait a minute, then retry.";
const SHARE_UNREACHABLE_MESSAGE = "The sharing service could not be reached. Check your connection, then retry.";
const SHARE_DAMAGED_MESSAGE = "This link is damaged or incomplete. Ask the sender for a new one.";
const SHARE_EMPTY_MESSAGE = "This link does not contain a pedigree.";
const MAX_SENDER_NAME_LENGTH = 120;

/** The payload was found, but no key on this device opens it. */
class ShareLockedError extends Error {}

function looksLikeRelayToken(token: string): boolean {
  return /^[A-Za-z0-9]{9,40}$/.test(token);
}

function relayFailureMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/expired|consumed/.test(message)) return SHARE_EXPIRED_MESSAGE;
  if (/rate limit|429/i.test(message)) return SHARE_BUSY_MESSAGE;
  return SHARE_UNREACHABLE_MESSAGE;
}

async function unpack(base64url: string): Promise<string> {
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(fromBase64urlToBase64(base64url));
  } catch {
    throw new Error(SHARE_DAMAGED_MESSAGE);
  }
  return isGzipCompressed(bytes) ? decompressBytes(bytes) : new TextDecoder().decode(bytes);
}

async function fetchPayload(token: string, access: ShareAccess): Promise<string> {
  const { ciphertext } = await access.receive(token).catch((err) => {
    throw new Error(relayFailureMessage(err));
  });
  return unpack(ciphertext);
}

async function openWithLinkKey(raw: string, linkKey: string): Promise<string | null> {
  try {
    const envelope = JSON.parse(raw);
    if (envelope?.v !== "symmetric-gcm") return null;
    const { decryptAesGcm, base64urlToBytes } = await import("@workspace/crypto");
    return await decryptAesGcm(envelope.ciphertext, envelope.nonce, base64urlToBytes(linkKey));
  } catch {
    return null;
  }
}

async function openWithPrivateKeys(raw: string, access: ShareAccess): Promise<string | null> {
  const { sodiumOpenSealedBox } = await import("@workspace/crypto");
  for (const { privateKey } of await access.privateKeys()) {
    try {
      return await sodiumOpenSealedBox(raw, privateKey);
    } catch {
      // Sealed for a different profile: try the next one.
    }
  }
  return null;
}

function readPedigree(json: string): Omit<SharedPedigreeView, "encrypted" | "decryptError"> | null {
  let data: PproExport;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (data?.format_version !== "1.0" || data.export_type !== "pedigree" || !data.pedigree) return null;
  const { title, canvas_data, notes } = data.pedigree;
  const sender = data.provenance?.exported_by_name;
  return {
    title,
    canvas_data: canvas_data ? JSON.stringify(canvas_data) : null,
    notes: notes ?? null,
    updated_at: data.provenance?.exported_at ?? new Date().toISOString(),
    sender_name: typeof sender === "string" ? sender.trim().slice(0, MAX_SENDER_NAME_LENGTH) || undefined : undefined,
  };
}

/** Returns the decrypted `.ppro` JSON, exactly as the sender wrote it. */
export async function readSharedPedigree(link: ShareLinkParts, access: ShareAccess): Promise<string> {
  const linkKey = new URLSearchParams(link.fragment ?? "").get("key");
  const raw = looksLikeRelayToken(link.token) ? await fetchPayload(link.token, access) : await unpack(link.token);

  const opened = (linkKey && (await openWithLinkKey(raw, linkKey))) || (await openWithPrivateKeys(raw, access));
  if (opened) return opened;
  if (readPedigree(raw)) return raw;
  throw new ShareLockedError(SHARE_LOCKED_MESSAGE);
}

/** Same as `readSharedPedigree`, but ready for the screen: every failure becomes a message to show. */
export async function viewSharedPedigree(link: ShareLinkParts, access: ShareAccess): Promise<SharedPedigreeView> {
  const unreadable = { title: "", canvas_data: null, notes: null, updated_at: new Date().toISOString() };
  try {
    const view = readPedigree(await readSharedPedigree(link, access));
    return view
      ? { ...view, encrypted: false }
      : { ...unreadable, encrypted: false, decryptError: SHARE_EMPTY_MESSAGE };
  } catch (err) {
    return {
      ...unreadable,
      encrypted: err instanceof ShareLockedError,
      decryptError: (err instanceof Error && err.message) || SHARE_DAMAGED_MESSAGE,
    };
  }
}
