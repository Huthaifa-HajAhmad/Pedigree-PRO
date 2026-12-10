/**
 * Pedigree PRO — Share link fragment cache
 *
 * A share link carries its decryption material in the URL fragment, e.g.
 * `#key=<base64url>` for relay links or `#token=<token>&key=<base64url>` for
 * offline links. Once the pedigree has been decrypted we strip the fragment from
 * the address bar so the secret does not linger in browser history, but the same
 * value is still needed if the recipient later clicks "Save to My Pedigrees".
 *
 * The first fragment observed for this document is cached in memory only — never
 * in web storage — so scrubbing the URL does not break a follow-up import.
 */

let cachedFragment: string | undefined;
let captured = false;

/**
 * Returns the URL fragment without the leading `#`, or `undefined` when the page
 * was opened without one. The value is captured on first call and reused
 * afterwards so it survives `history.replaceState` scrubbing.
 */
export function getShareFragment(): string | undefined {
  if (!captured) {
    captured = true;
    if (typeof window !== "undefined") {
      const hash = window.location.hash;
      if (hash.length > 1) {
        try {
          cachedFragment = decodeURIComponent(hash.slice(1)) || undefined;
        } catch {
          // Malformed percent-encoding — fall back to the raw fragment.
          cachedFragment = hash.slice(1) || undefined;
        }
      }
    }
  }
  return cachedFragment;
}

/**
 * Extracts the symmetric decryption key from the cached fragment, accepting both
 * `key=<k>` and bare/parametrised fragments. Mirrors the parsing used by the
 * browser backend so desktop and standalone share links behave identically.
 */
export function getShareSymmetricKey(): string | undefined {
  const fragment = getShareFragment();
  if (!fragment) return undefined;
  try {
    const key = new URLSearchParams(fragment).get("key");
    if (key) return key;
  } catch {
    // ignore malformed fragments
  }
  if (fragment.startsWith("key=")) return fragment.slice(4) || undefined;
  return undefined;
}

/** Test-only: forget the cached fragment. */
export function resetShareFragmentCache(): void {
  cachedFragment = undefined;
  captured = false;
}
