import { constantTimeEqual } from "./tokens";

/**
 * Replies to a share. A colleague who accepts an invite leaves one small reply,
 * and only the sender of the invite can collect it. Like every share, the reply is
 * encrypted before it arrives here, so the relay cannot read it.
 */
interface ReplyStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface ReplyResult {
  status: number;
  body: Record<string, unknown>;
}

const MAX_REPLY_CHARS = 8 * 1024;
const MIN_KV_TTL_SECONDS = 60;
const TOKEN = /^[A-Za-z0-9]{8,64}$/;

/** A share token never contains ":", so a reply cannot be fetched as if it were a share. */
export const replyKey = (shareToken: string) => `reply:${shareToken}`;

const failure = (status: number, error: string): ReplyResult => ({ status, body: { error } });

async function findShare(store: ReplyStore, body: Record<string, unknown>) {
  const token = body.share_token;
  if (typeof token !== "string" || !TOKEN.test(token)) return failure(400, "Invalid or missing 'share_token' field");
  const record = await store.get(token);
  if (!record) return failure(404, "Share token not found or expired");
  return { token, share: JSON.parse(record) as { revoke_token?: string; expires_at?: number } };
}

/** Stores the reply until the share expires. The first reply stays; later ones are refused. */
export async function saveReply(store: ReplyStore, body: Record<string, unknown>): Promise<ReplyResult> {
  const { ciphertext } = body;
  if (typeof ciphertext !== "string" || !ciphertext) return failure(400, "Missing or invalid 'ciphertext' field");
  if (ciphertext.length > MAX_REPLY_CHARS) return failure(413, "Reply exceeds maximum allowed size (8 KB)");

  const found = await findShare(store, body);
  if ("status" in found) return found;
  if (await store.get(replyKey(found.token))) return failure(409, "This share already has a reply");

  const secondsLeft = Math.ceil(((found.share.expires_at ?? 0) - Date.now()) / 1000);
  await store.put(replyKey(found.token), ciphertext, { expirationTtl: Math.max(MIN_KV_TTL_SECONDS, secondsLeft) });
  return { status: 200, body: { saved: true } };
}

/** Gives the reply to whoever holds the revoke token, which only the sender of the share has. */
export async function readReply(store: ReplyStore, body: Record<string, unknown>): Promise<ReplyResult> {
  const found = await findShare(store, body);
  if ("status" in found) return found;
  const provided = typeof body.revoke_token === "string" ? body.revoke_token : "";
  if (!found.share.revoke_token || !constantTimeEqual(found.share.revoke_token, provided)) {
    return failure(401, "Unauthorized: invalid revoke token");
  }
  return { status: 200, body: { ciphertext: await store.get(replyKey(found.token)) } };
}
