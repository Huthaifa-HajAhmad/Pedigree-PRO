import { isTauriRuntime } from "@workspace/api-client-react";
import { base64urlToBytes, bytesToBase64url } from "@workspace/crypto";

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

export function formatRemainingExpiry(expiresAt: string): string {
  const expiryMs = new Date(expiresAt).getTime();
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
  const body = encodeURIComponent(
    `View the shared pedigree:\n\n${shareUrl}\n\nUsing the Pedigree PRO desktop app? Choose "Open shared link" on the dashboard and paste this link.\n\n— Sent via Pedigree PRO`,
  );
  return `mailto:?subject=${subject}&body=${body}`;
}

export function buildInviteEmailUrl(senderName: string, url: string): string {
  const subject = encodeURIComponent(`${senderName} invites you to connect — Pedigree PRO`);
  const body = encodeURIComponent(
    `Open this link to connect, so we can send each other pedigrees that only we can open:\n\n${url}\n\nUsing the Pedigree PRO desktop app? Choose "Open shared link" on the dashboard and paste this link.\n\nAfterwards, let's compare the check code by phone.`,
  );
  return `mailto:?subject=${subject}&body=${body}`;
}

/** Address of the web app that links point to. The desktop app has no public address of its own. */
export function shareAppUrl(): string {
  const url = isTauriRuntime()
    ? (import.meta.env.VITE_PUBLIC_APP_URL ?? "https://pedigree-pro.pages.dev")
    : `${window.location.origin}${import.meta.env.BASE_URL}`;
  return url.replace(/\/+$/, "");
}
