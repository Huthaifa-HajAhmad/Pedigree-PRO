import type { ShareResult } from "./types";

const RELAY_BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as { env?: Record<string, string> }).env?.VITE_RELAY_URL) ||
  "https://pedigreepro-relay.pedigreepro.workers.dev";

/** Uploads can be up to 2 MB, so they get more time than the small requests. */
const UPLOAD_TIMEOUT_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

async function postToRelay(path: string, body: unknown, timeoutMs: number): Promise<Response> {
  try {
    return await fetch(`${RELAY_BASE_URL}/api/relay/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error("Relay request timed out — please check your connection and try again");
    }
    throw new Error("Unable to connect to the sharing relay service. Please check your network connection.");
  }
}

async function relayErrorText(response: Response): Promise<string> {
  const fallback = `HTTP ${response.status}`;
  const body = await response.json().catch(() => null);
  return body?.error ?? body?.message ?? fallback;
}

export async function relay_share(args: {
  ciphertext: string;
  encrypted_key: string;
  ttl_hours?: number;
}): Promise<ShareResult> {
  const response = await postToRelay(
    "share",
    { ciphertext: args.ciphertext, encrypted_key: args.encrypted_key, ttl_hours: args.ttl_hours ?? 168 },
    UPLOAD_TIMEOUT_MS,
  );
  if (!response.ok) throw new Error(`Relay error: ${await relayErrorText(response)}`);

  const result = await response.json();
  if (!result || typeof result !== "object" || typeof result.share_token !== "string") {
    throw new Error("Invalid response received from relay: missing required fields");
  }
  return {
    share_token: result.share_token,
    share_url: `${window.location.origin}/share/${result.share_token}`,
    revoke_token: typeof result.revoke_token === "string" ? result.revoke_token : undefined,
    expires_at: typeof result.expires_at === "string" ? result.expires_at : undefined,
  };
}

export async function relay_receive(args: { share_token: string }): Promise<{
  ciphertext: string;
  encrypted_key: string;
}> {
  if (!/^[a-zA-Z0-9+/=_-]+$/.test(args.share_token)) {
    throw new Error("Invalid share token format");
  }

  const response = await postToRelay("receive", { share_token: args.share_token }, REQUEST_TIMEOUT_MS);
  if (response.status === 404) throw new Error("Share token expired or not found");
  if (response.status === 410) throw new Error("Share token already consumed");
  if (!response.ok) {
    throw new Error(`Relay error: ${response.status >= 500 ? "Server error" : await relayErrorText(response)}`);
  }

  const data = await response.json();
  if (typeof data?.ciphertext !== "string" || typeof data.encrypted_key !== "string") {
    throw new Error("Invalid response received from relay: missing required fields");
  }
  return { ciphertext: data.ciphertext, encrypted_key: data.encrypted_key };
}

export async function relay_revoke(args: { share_token: string; revoke_token?: string }): Promise<void> {
  const response = await postToRelay(
    "revoke",
    { share_token: args.share_token, revoke_token: args.revoke_token },
    REQUEST_TIMEOUT_MS,
  );
  if (!response.ok) throw new Error(await relayErrorText(response));
}

/** Leaves an encrypted reply to a share. Only its sender can collect it. */
export async function relay_reply(args: { share_token: string; ciphertext: string }): Promise<void> {
  const response = await postToRelay("reply", args, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error(await relayErrorText(response));
}

/** Collects the reply to one of my shares. Null means there is no reply yet. */
export async function relay_read_reply(args: { share_token: string; revoke_token: string }): Promise<string | null> {
  const response = await postToRelay("reply/read", args, REQUEST_TIMEOUT_MS);
  if (!response.ok) throw new Error(await relayErrorText(response));
  const data = await response.json();
  return typeof data?.ciphertext === "string" ? data.ciphertext : null;
}
