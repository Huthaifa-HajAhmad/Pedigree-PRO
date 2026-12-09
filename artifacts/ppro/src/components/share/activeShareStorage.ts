// Saves, loads and forgets the active share link for a pedigree, sealing the secret parts on disk.
export interface ActiveShareRecord {
  token: string;
  shareUrl: string;
  revokeToken?: string;
  expiresAt?: string;
  /** "offline" when the link itself carries the pedigree because the relay was not used. */
  delivery?: "relay" | "offline";
  /** Why the relay was not used. Known only for this session, not after a reload. */
  relayError?: string;
}

/** Bumped when the on-disk shape of the active-share record changes. */
const ACTIVE_SHARE_VERSION = 2;

export function removeActiveShare(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage disabled
  }
}

/**
 * Persists the active share so the clinician can revoke it after a reload.
 *
 * The share URL carries the symmetric decryption key in its `#…` fragment, and
 * the revoke token authorises deletion, so neither is ever written to
 * `localStorage` in plaintext. Both are sealed with the device-bound draft key
 * (IndexedDB + AES-GCM); only the opaque share token and the expiry stay clear.
 */
export async function saveActiveShare(key: string, share: ActiveShareRecord): Promise<void> {
  try {
    const { encryptDraft } = await import("@workspace/browser-backend");
    const sealed = await encryptDraft(
      JSON.stringify({ shareUrl: share.shareUrl, revokeToken: share.revokeToken ?? null })
    );
    localStorage.setItem(
      key,
      JSON.stringify({
        v: ACTIVE_SHARE_VERSION,
        token: share.token,
        expiresAt: share.expiresAt ?? null,
        delivery: share.delivery ?? null,
        sealed,
      })
    );
  } catch {
    // No device-bound key (or storage disabled): keep the share in memory for
    // this session only rather than writing a secret to disk.
  }
}

/** Reads the stored record. Drops it when it is unreadable or past its expiry. */
function readStoredRecord(key: string): Record<string, unknown> | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    removeActiveShare(key);
    return null;
  }
  if (!parsed) {
    removeActiveShare(key);
    return null;
  }

  const expiresAt = typeof parsed.expiresAt === "string" ? parsed.expiresAt : undefined;
  if (expiresAt) {
    const expiryMs = new Date(expiresAt).getTime();
    if (Number.isFinite(expiryMs) && Date.now() >= expiryMs) {
      removeActiveShare(key);
      return null;
    }
  }
  return parsed;
}

// v1 records kept the whole URL — key fragment included — in plaintext.
// Upgrade them in place: re-seal, then continue with the same session.
async function upgradeLegacyShare(
  key: string,
  parsed: Record<string, unknown>,
  expiresAt: string | undefined
): Promise<ActiveShareRecord | null> {
  if (typeof parsed.token !== "string" || typeof parsed.shareUrl !== "string") {
    removeActiveShare(key);
    return null;
  }
  const legacy: ActiveShareRecord = {
    token: parsed.token,
    shareUrl: parsed.shareUrl,
    revokeToken: typeof parsed.revokeToken === "string" ? parsed.revokeToken : undefined,
    expiresAt,
  };
  await saveActiveShare(key, legacy);
  return legacy;
}

async function unsealShare(
  key: string,
  parsed: Record<string, unknown>,
  expiresAt: string | undefined
): Promise<ActiveShareRecord | null> {
  if (typeof parsed.token !== "string" || typeof parsed.sealed !== "string") {
    removeActiveShare(key);
    return null;
  }

  try {
    const { decryptDraft } = await import("@workspace/browser-backend");
    const inner = JSON.parse(await decryptDraft(parsed.sealed)) as {
      shareUrl?: unknown;
      revokeToken?: unknown;
    };
    if (typeof inner.shareUrl !== "string") {
      removeActiveShare(key);
      return null;
    }
    return {
      token: parsed.token,
      shareUrl: inner.shareUrl,
      revokeToken: typeof inner.revokeToken === "string" ? inner.revokeToken : undefined,
      expiresAt,
      delivery: parsed.delivery === "offline" ? "offline" : undefined,
    };
  } catch {
    // Device-bound key is gone (IndexedDB cleared): the URL cannot be recovered.
    removeActiveShare(key);
    return null;
  }
}

export async function loadActiveShare(key: string): Promise<ActiveShareRecord | null> {
  const parsed = readStoredRecord(key);
  if (!parsed) return null;
  const expiresAt = typeof parsed.expiresAt === "string" ? parsed.expiresAt : undefined;
  if (typeof parsed.v !== "number") return upgradeLegacyShare(key, parsed, expiresAt);
  return unsealShare(key, parsed, expiresAt);
}
