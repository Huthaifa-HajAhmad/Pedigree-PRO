/** Talks to the sharing relay over HTTP: uploads a share, receives one, and revokes one. */

import { decodeLocalToken } from "./encoding";
import { shareOrigin } from "./link";
import { DamagedShareError, isRecord } from "./payload";
import type { ShareResult } from "../types";

const RELAY_BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as { env?: Record<string, string> }).env?.VITE_RELAY_URL) ||
  "https://pedigreepro-relay.pedigreepro.workers.dev";

/** The text the relay uses when it no longer holds a share (HTTP 404). Keep in step with relay.rs. */
export const SHARE_EXPIRED_REASON = "Share token expired or not found";
/** The text the relay uses when a share was already opened (HTTP 410). Keep in step with relay.rs. */
export const SHARE_CONSUMED_REASON = "Share token already consumed";
/** Shown when the sharing service cannot be reached, or answers with a server error. Same text as the desktop build. */
export const RELAY_UNREACHABLE_MESSAGE = "Couldn't reach the sharing service. Check your connection and try again.";

/** What the sharing relay said about a relay token. */
export type RelayFetch =
  | { status: "payload"; raw: string }
  | { status: "expired" }
  | { status: "consumed" }
  | { status: "unreachable" }
  | { status: "damaged" }
  | { status: "unavailable" };

/**
 * Fetches and unpacks a payload from the relay. Reports "expired" or "consumed" when the relay
 * refuses the share, "unreachable" when the service cannot be reached, "damaged" when the reply
 * or its payload cannot be read, and "unavailable" for any other failure.
 */
export async function fetchRelayRaw(token: string): Promise<RelayFetch> {
  try {
    const relayData = await receiveFromRelay({ share_token: token });
    const raw = await decodeLocalToken(relayData.ciphertext);
    return raw === null ? { status: "damaged" } : { status: "payload", raw };
  } catch (err) {
    if (err instanceof DamagedShareError) return { status: "damaged" };
    const reason = err instanceof Error ? err.message : "";
    if (reason === SHARE_EXPIRED_REASON) return { status: "expired" };
    if (reason === SHARE_CONSUMED_REASON) return { status: "consumed" };
    if (reason === RELAY_UNREACHABLE_MESSAGE) return { status: "unreachable" };
    return { status: "unavailable" };
  }
}

export async function relay_share(args: {
  ciphertext: string;
  encrypted_key: string;
  ttl_hours?: number;
}): Promise<ShareResult> {
  const response = await fetch(`${RELAY_BASE_URL}/api/relay/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ciphertext: args.ciphertext,
      encrypted_key: args.encrypted_key,
      ttl_hours: args.ttl_hours ?? 168,
    }),
  });

  if (!response.ok) {
    if (response.status === 404 || response.status === 410) {
      throw new Error("Share token expired or not found");
    }
    const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
    throw new Error(`Relay error: ${errorData.error ?? errorData.message ?? response.statusText}`);
  }

  const result = await response.json();
  if (!result || typeof result !== "object" || typeof result.share_token !== "string") {
    throw new Error("Invalid response received from relay: missing required fields");
  }
  return {
    share_token: result.share_token,
    share_url: `${shareOrigin()}/share/${result.share_token}`,
    revoke_token: typeof result.revoke_token === "string" ? result.revoke_token : undefined,
    expires_at: typeof result.expires_at === "string" ? result.expires_at : undefined,
  };
}

async function receiveFromRelay(args: { share_token: string }): Promise<{
  ciphertext: string;
  encrypted_key: string;
}> {
  if (!/^[a-zA-Z0-9+/=_-]+$/.test(args.share_token)) {
    throw new Error("Invalid share token format");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`${RELAY_BASE_URL}/api/relay/receive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ share_token: args.share_token }),
      credentials: "omit",
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      await throwReceiveFailure(response);
    }

    // A reply that is not JSON, or lacks a field, means the share's data is damaged.
    const data: unknown = await response.json().catch(() => undefined);
    if (!isRecord(data) || typeof data.ciphertext !== "string" || typeof data.encrypted_key !== "string") {
      throw new DamagedShareError();
    }
    return {
      ciphertext: data.ciphertext,
      encrypted_key: data.encrypted_key,
    };
  } catch (err) {
    clearTimeout(timeoutId);
    // A timeout (AbortError) or a failed connection (TypeError) means the service was not reached.
    if (err instanceof Error && (err.name === "AbortError" || err instanceof TypeError)) {
      throw new Error(RELAY_UNREACHABLE_MESSAGE);
    }
    throw err;
  }
}

/** Throws the error for a failed receive: expired, consumed, unreachable, or the relay's own message. */
async function throwReceiveFailure(response: Response): Promise<never> {
  if (response.status === 404) {
    throw new Error(SHARE_EXPIRED_REASON);
  }
  if (response.status === 410) {
    throw new Error(SHARE_CONSUMED_REASON);
  }
  // A server error, a timeout (408) or "too many requests" (429): trying again later can work.
  if (response.status >= 500 || response.status === 408 || response.status === 429) {
    throw new Error(RELAY_UNREACHABLE_MESSAGE);
  }
  const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
  const message = errorData.error ?? errorData.message ?? response.statusText;
  throw new Error(`Relay error: ${message}`);
}

export async function relay_revoke(args: { share_token: string; revoke_token?: string }): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${RELAY_BASE_URL}/api/relay/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ share_token: args.share_token, revoke_token: args.revoke_token }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok && response.status !== 204) {
      const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
      throw new Error(errorData.error ?? `Failed to revoke share token: HTTP ${response.status}`);
    }
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Relay request timed out — please check your connection and try again");
    }
    if (err instanceof TypeError && err.message === "Failed to fetch") {
      throw new Error("Unable to connect to the sharing relay service. Please check your network connection.");
    }
    throw err;
  }
}
