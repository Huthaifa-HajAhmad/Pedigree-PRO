import { decryptDraft, encryptDraft } from "@workspace/api-client-react";
import { safeGetItem, safeRemoveItem, safeSetItem } from "@/lib/safe-local-storage";

/**
 * Remembers the active share links of each pedigree, so every one of them can
 * still be revoked later.
 *
 * A share URL can carry its decryption key after `#`, and the revoke token allows
 * deletion, so neither is ever written to `localStorage` in plain text. Both are
 * sealed with the device's draft key (IndexedDB + AES-GCM). Only the share token
 * and the expiry stay readable.
 */
export interface ShareLinkRecord {
  token: string;
  shareUrl: string;
  revokeToken?: string;
  /** Missing only for old links that hold the whole pedigree. Those never expire. */
  expiresAt?: string;
  createdAt?: string;
  /** The recipient's public key. Missing for an open link. */
  recipientKey?: string;
}

interface StoredLink {
  token: string;
  expiresAt?: string | null;
  sealed: string;
}

/** Bumped when the stored shape changes. Versions 1 and 2 held a single link. */
const STORAGE_VERSION = 3;
/** Relay tokens have 22 characters. Anything this long is the encrypted pedigree itself. */
const MAX_RELAY_TOKEN_LENGTH = 64;

const storageKey = (pedigreeId: number) => `ppro:active_share:${pedigreeId}`;

/** True for links made by older versions without the relay. They cannot expire or be revoked. */
export function isSelfContained(link: { token: string }): boolean {
  return link.token.length > MAX_RELAY_TOKEN_LENGTH;
}

function hasExpired(link: StoredLink): boolean {
  if (isSelfContained(link) || !link.expiresAt) return false;
  return Date.now() >= new Date(link.expiresAt).getTime();
}

function isStoredLink(value: unknown): value is StoredLink {
  const link = value as Partial<StoredLink> | null;
  return typeof link?.token === "string" && typeof link.sealed === "string";
}

function writeLinks(pedigreeId: number, links: StoredLink[]): void {
  if (links.length === 0) safeRemoveItem(storageKey(pedigreeId));
  else safeSetItem(storageKey(pedigreeId), JSON.stringify({ v: STORAGE_VERSION, links }));
}

async function seal(link: ShareLinkRecord): Promise<StoredLink> {
  const { token, expiresAt, ...secret } = link;
  return { token, expiresAt, sealed: await encryptDraft(JSON.stringify(secret)) };
}

async function unseal(stored: StoredLink): Promise<ShareLinkRecord | null> {
  try {
    const secret = JSON.parse(await decryptDraft(stored.sealed));
    if (typeof secret.shareUrl !== "string") return null;
    return {
      token: stored.token,
      shareUrl: secret.shareUrl,
      revokeToken: secret.revokeToken ?? undefined,
      createdAt: secret.createdAt,
      recipientKey: secret.recipientKey,
      expiresAt: isSelfContained(stored) ? undefined : (stored.expiresAt ?? undefined),
    };
  } catch {
    // The device key is gone (site data was cleared), so this link cannot be read again.
    return null;
  }
}

function parseStored(pedigreeId: number): Record<string, unknown> | null {
  try {
    return JSON.parse(safeGetItem(storageKey(pedigreeId)) ?? "null");
  } catch {
    return null;
  }
}

/** Reads the stored links and brings records from older versions into the current shape. */
async function readLinks(pedigreeId: number): Promise<StoredLink[]> {
  const stored = parseStored(pedigreeId);
  if (!stored) return [];
  if (Array.isArray(stored.links)) return stored.links.filter(isStoredLink);
  if (isStoredLink(stored)) return [{ token: stored.token, expiresAt: stored.expiresAt, sealed: stored.sealed }];
  if (typeof stored.token !== "string" || typeof stored.shareUrl !== "string") return [];
  // Version 1 kept the whole URL readable, key included.
  return [await seal(stored as unknown as ShareLinkRecord)];
}

export async function loadShareLinks(pedigreeId: number): Promise<ShareLinkRecord[]> {
  const stored = (await readLinks(pedigreeId)).filter((link) => !hasExpired(link));
  const opened = await Promise.all(stored.map(unseal));
  writeLinks(
    pedigreeId,
    stored.filter((_, i) => opened[i]),
  );
  return opened.filter((link) => link !== null);
}

export async function addShareLink(pedigreeId: number, link: ShareLinkRecord): Promise<void> {
  const sealed = await seal(link);
  writeLinks(pedigreeId, [sealed, ...(await readLinks(pedigreeId))]);
}

export function removeShareLink(pedigreeId: number, token: string): void {
  const links = parseStored(pedigreeId)?.links;
  if (Array.isArray(links)) {
    writeLinks(
      pedigreeId,
      links.filter(isStoredLink).filter((link) => link.token !== token),
    );
  }
}
