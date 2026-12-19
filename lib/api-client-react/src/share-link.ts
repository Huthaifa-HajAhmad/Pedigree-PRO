import type { ShareLinkParts } from "@workspace/browser-backend";

const TOKEN = /^[A-Za-z0-9_-]{8,}$/;
const LINK_KEY = /^[A-Za-z0-9_-]{43}$/;

/** Decodes `%3D` and similar. Mail programs sometimes escape the part after `#`. */
function unescape(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}

/** Keeps only `token` and `key`. Returns null when one of them has the wrong shape. */
function readFragment(hash: string): { fragment?: string } | null {
  const text = unescape(hash.slice(1));
  if (text === null) return null;

  const params = new URLSearchParams(text);
  const token = params.get("token");
  const key = params.get("key");
  if ((token !== null && !TOKEN.test(token)) || (key !== null && !LINK_KEY.test(key))) return null;

  const parts = [token && `token=${token}`, key && `key=${key}`].filter(Boolean);
  return { fragment: parts.join("&") || undefined };
}

/**
 * Reads a pasted share link, or returns null when the text is not one.
 *
 * Only the token and the key are taken from it. The address itself is never
 * opened or fetched, so a link to a strange site can do no harm.
 */
export function parseShareLink(input: string): ShareLinkParts | null {
  return parseLink(input, /\/share\/([^/]+)\/?$/);
}

/** Reads a pasted colleague invite in the same careful way. An invite always carries its key. */
export function parseInviteLink(input: string): ShareLinkParts | null {
  const link = parseLink(input, /\/invite\/([^/]+)\/?$/);
  return link?.fragment?.startsWith("key=") ? link : null;
}

function parseLink(input: string, path: RegExp): ShareLinkParts | null {
  const text = input.trim();
  if (!URL.canParse(text)) return null;

  const url = new URL(text);
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const token = path.exec(url.pathname)?.[1];
  const rest = readFragment(url.hash);
  if (!token || !TOKEN.test(token) || !rest) return null;
  return { token, fragment: rest.fragment };
}
