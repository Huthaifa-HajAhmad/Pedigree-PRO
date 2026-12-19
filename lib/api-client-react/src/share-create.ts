import { logShareEvent, relayRevoke, relayShare, sharePedigree } from "./backend-client";

export interface CreateShareLinkInput {
  pedigreeId: number;
  /** The recipient's public key. Empty for an open link that anyone holding it can read. */
  recipientKey: string;
  sender: { key: string; name?: string };
  includeVersions: boolean;
  ttlHours: number;
  /** Address of the web app the link points to, without a slash at the end. */
  appUrl: string;
}

export interface CreatedShareLink {
  token: string;
  shareUrl: string;
  revokeToken?: string;
  expiresAt: string;
}

export interface RevokeShareLinkInput {
  pedigreeId: number;
  token: string;
  revokeToken?: string;
  recipientKey?: string;
  senderKey: string;
}

/** Turns an error from the relay into something a clinician can act on. Both backends only send text. */
export function relayFailureMessage(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/exceeds maximum|413/i.test(message)) {
    return "This pedigree is too large to share as a link (the limit is 2 MB).";
  }
  if (/rate limit|429/i.test(message)) {
    return "Too many sharing requests were made in a short time. Wait a minute, then try again.";
  }
  return "The sharing service could not be reached. Check your internet connection, then try again.";
}

async function encryptForLink(pproJson: string, recipientKey: string) {
  const crypto = await import("@workspace/crypto");
  if (recipientKey) {
    return { payload: await crypto.sodiumSealBox(pproJson, recipientKey), fragment: "" };
  }
  const linkKey = crypto.generateSymmetricKey();
  const { ciphertext, nonce } = await crypto.encryptAesGcm(pproJson, linkKey);
  return {
    payload: JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext }),
    fragment: `#key=${crypto.bytesToBase64url(linkKey)}`,
  };
}

/** The link already works (or is already gone) at this point, so a failed log entry must not hide that. */
async function logQuietly(event: Parameters<typeof logShareEvent>[0]): Promise<void> {
  await logShareEvent(event).catch(() => console.error("[sharing] The share log entry could not be saved."));
}

/**
 * Encrypts a pedigree on this device, uploads it to the relay and returns the link.
 * Without the relay there is no link: one that works without it could never expire or be revoked.
 */
export async function createShareLink(input: CreateShareLinkInput): Promise<CreatedShareLink> {
  const { pedigreeId, recipientKey, sender, ttlHours } = input;
  const pproJson = await sharePedigree(pedigreeId, {
    exporter_key: sender.key,
    sender_name: sender.name,
    include_versions: input.includeVersions,
  });
  const { payload, fragment } = await encryptForLink(pproJson, recipientKey);
  const { compressString, toBase64url, bytesToBase64 } = await import("@workspace/browser-backend");
  const body = toBase64url(bytesToBase64(await compressString(payload)));

  const uploaded = await relayShare(body, "", ttlHours).catch((err) => {
    throw new Error(relayFailureMessage(err));
  });
  await logQuietly({
    pedigree_id: pedigreeId,
    action: "shared",
    recipient_public_key: recipientKey || undefined,
    encrypted_by_key: sender.key,
  });
  return {
    token: uploaded.share_token,
    shareUrl: `${input.appUrl}/share/${uploaded.share_token}${fragment}`,
    revokeToken: uploaded.revoke_token,
    expiresAt: uploaded.expires_at ?? new Date(Date.now() + ttlHours * 3_600_000).toISOString(),
  };
}

/** Deletes a share from the relay. A link that has already expired counts as done. */
export async function revokeShareLink(input: RevokeShareLinkInput): Promise<"revoked" | "already-gone"> {
  const alreadyGone = await relayRevoke(input.token, input.revokeToken).then(
    () => false,
    (err) => {
      const message = err instanceof Error ? err.message : String(err);
      if (/not found or expired/i.test(message)) return true;
      throw new Error(relayFailureMessage(err));
    },
  );
  if (alreadyGone) return "already-gone";
  await logQuietly({
    pedigree_id: input.pedigreeId,
    action: "revoked",
    recipient_public_key: input.recipientKey || undefined,
    encrypted_by_key: input.senderKey,
  });
  return "revoked";
}
