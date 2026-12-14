import { decryptDraft, encryptDraft, isTauriRuntime } from "@workspace/api-client-react";
import { base64urlToBytes, bytesToBase64url } from "@workspace/crypto";
import { safeGetItem, safeRemoveItem, safeSetItem } from "@/lib/safe-local-storage";

export interface ActiveShareRecord {
  token: string;
  shareUrl: string;
  revokeToken?: string;
  expiresAt?: string;
}

/** Bumped when the on-disk shape of the active-share record changes. */
const ACTIVE_SHARE_VERSION = 2;

export function getActiveShareStorageKey(pedigreeId: number): string {
  return `ppro:active_share:${pedigreeId}`;
}

export function removeActiveShare(key: string): void {
  safeRemoveItem(key);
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
    const sealed = await encryptDraft(
      JSON.stringify({ shareUrl: share.shareUrl, revokeToken: share.revokeToken ?? null }),
    );
    safeSetItem(
      key,
      JSON.stringify({
        v: ACTIVE_SHARE_VERSION,
        token: share.token,
        expiresAt: share.expiresAt ?? null,
        sealed,
      }),
    );
  } catch {
    // No device-bound key (or storage disabled): keep the share in memory for
    // this session only rather than writing a secret to disk.
  }
}

export async function loadActiveShare(key: string): Promise<ActiveShareRecord | null> {
  const raw = safeGetItem(key);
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

  // v1 records kept the whole URL — key fragment included — in plaintext.
  // Upgrade them in place: re-seal, then continue with the same session.
  if (typeof parsed.v !== "number") {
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

  if (typeof parsed.token !== "string" || typeof parsed.sealed !== "string") {
    removeActiveShare(key);
    return null;
  }

  try {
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
    };
  } catch {
    // Device-bound key is gone (IndexedDB cleared): the URL cannot be recovered.
    removeActiveShare(key);
    return null;
  }
}

const BASE64_OR_URL_KEY_RE = /^(?:[A-Za-z0-9_-]{43}|[A-Za-z0-9+/_-]{43}=)$/;

export function validateRecipientPublicKey(
  rawInput: string,
  ownPublicKey?: string | null,
): { ok: true; key: string } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: true, key: "" };
  }

  if (trimmed.toLowerCase() === "anonymous") {
    return {
      ok: false,
      error: 'Leave this field blank for an open encrypted link instead of entering "anonymous".',
    };
  }

  if (!BASE64_OR_URL_KEY_RE.test(trimmed)) {
    return {
      ok: false,
      error: "Invalid key format. Paste a 43-character base64url Ed25519 public key, or leave blank.",
    };
  }

  let decoded: Uint8Array;
  try {
    decoded = base64urlToBytes(trimmed);
  } catch {
    return {
      ok: false,
      error: "Invalid key encoding. Paste a valid 32-byte Ed25519 public key, or leave blank.",
    };
  }

  if (decoded.length !== 32) {
    return {
      ok: false,
      error: "Ed25519 public keys must decode to exactly 32 bytes.",
    };
  }

  const canonicalKey = bytesToBase64url(decoded);
  if (ownPublicKey && canonicalKey === ownPublicKey.trim()) {
    return {
      ok: false,
      error: "You entered your own sharing key. Leave blank for an open link, or paste a colleague's key.",
    };
  }

  return { ok: true, key: canonicalKey };
}

export function formatRemainingExpiry(expiresAt?: string): string {
  if (!expiresAt) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 7);
    const formatted = fallback.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    return `Expires in 7 days (${formatted})`;
  }

  const expiryMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(expiryMs)) {
    return "Expires in 7 days";
  }

  const formatted = new Date(expiryMs).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const diffMs = expiryMs - Date.now();
  if (diffMs <= 0) {
    return `Expired (${formatted})`;
  }

  const totalMinutes = Math.max(1, Math.ceil(diffMs / (1000 * 60)));
  if (totalMinutes < 60) {
    return `Expires in ${totalMinutes} minute${totalMinutes === 1 ? "" : "s"} (${formatted})`;
  }

  const totalHours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (totalHours < 24) {
    return `Expires in ${totalHours} hour${totalHours === 1 ? "" : "s"} (${formatted})`;
  }

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return `Expires in ${days} day${days === 1 ? "" : "s"} (${formatted})`;
}

export async function openShareExternalUrl(url: string, fallbackMode: "location" | "tab"): Promise<void> {
  try {
    if (isTauriRuntime()) {
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(url);
      return;
    }
  } catch {
    // Fall through to browser open/navigation.
  }

  if (fallbackMode === "location") {
    window.location.href = url;
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function buildShareEmailUrl(senderName: string, shareUrl: string): string {
  const subject = encodeURIComponent(`${senderName} shared a pedigree with you — Pedigree PRO`);
  const body = encodeURIComponent(`View the shared pedigree:\n\n${shareUrl}\n\n— Sent via Pedigree PRO`);
  return `mailto:?subject=${subject}&body=${body}`;
}
