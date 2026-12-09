/** Reads share links: the short code, the relay token and the key in the URL fragment. Also builds the site address links point at. */

import { exec, queryOne } from "../../db/sql";

export function looksLikeRelayToken(token: string): boolean {
  return /^[A-Za-z0-9]{9,40}$/.test(token);
}

function isShortCode(token: string): boolean {
  return /^[A-Za-z0-9]{8}$/.test(token);
}

function resolveShortCode(shortCode: string): string | null {
  const row = queryOne<{ token: string }>("SELECT token FROM share_links WHERE short_code = ? LIMIT 1", [shortCode]);
  return row?.token ?? null;
}

export function cleanupExpiredShareLinks(): void {
  exec("DELETE FROM share_links WHERE created_at < datetime('now', '-7 days')", []);
}

export function extractKeyFromLocationOrFallback(fallbackToken?: string): string | undefined {
  if (typeof window !== "undefined" && window.location.hash) {
    const hash = window.location.hash.slice(1);
    const params = new URLSearchParams(hash);
    const k = params.get("key");
    if (k) return k;
    if (hash.startsWith("key=")) return hash.slice(4);
  }
  if (fallbackToken) {
    try {
      const params = new URLSearchParams(fallbackToken);
      const k = params.get("key");
      if (k) return k;
    } catch {}
  }
  return undefined;
}

/**
 * Returns the token to decode. A short code is looked up in this browser first.
 * If it is not here (the link came from another device), the `token` parameter
 * of the URL fragment is used instead.
 */
export function resolveShareToken(shareToken: string, fallbackFragment?: string): string | null {
  if (!isShortCode(shareToken)) return shareToken;
  const fragmentToken = fallbackFragment ? new URLSearchParams(fallbackFragment).get("token") : null;
  return resolveShortCode(shareToken) ?? fragmentToken;
}

/** The site address that share links point at: the public site inside the desktop app, otherwise this page's origin. */
export function shareOrigin(): string {
  return typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
    ? "https://pedigree-pro.pages.dev"
    : window.location.origin;
}
