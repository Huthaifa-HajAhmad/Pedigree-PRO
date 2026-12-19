/**
 * Pedigree PRO — Share link keys, kept in memory
 *
 * A share link carries its decryption key after the `#` sign, for example
 * `#key=<base64url>`. The page removes that part from the address bar once the
 * pedigree is open, so the key does not stay in the browser history. "Save to My
 * Pedigrees" still needs it later, so it is kept here.
 *
 * Each link has its own entry, so opening a second link never uses the key of
 * the first one. The entries are never written to web storage.
 */

const fragments = new Map<string, string>();

/** Stores the part after `#` for a link that was pasted into the app. */
export function rememberShareFragment(token: string, fragment: string | undefined): void {
  if (fragment) fragments.set(token, fragment);
  else fragments.delete(token);
}

function fragmentInAddressBar(token: string): string | undefined {
  if (typeof window === "undefined" || window.location.hash.length < 2) return undefined;
  if (!/\/(share|invite)\/[^/]+$/.test(window.location.pathname)) return undefined;
  if (!window.location.pathname.endsWith(`/${token}`)) return undefined;
  const raw = window.location.hash.slice(1);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Returns the part after `#` for this link, without the `#`. The address bar wins over the stored value. */
export function getShareFragment(token: string): string | undefined {
  const current = fragmentInAddressBar(token);
  if (current) fragments.set(token, current);
  return fragments.get(token);
}
