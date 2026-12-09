/** Creates a share link for a pedigree: uploads the sealed export to the relay, or falls back to a link that carries the data. */

import { exec, queryOne } from "../../db/sql";
import { export_pedigree_ppro } from "../export-pedigree";
import type { ShareLinkResult } from "../types";
import { bytesToBase64, compressString, toBase64url } from "./encoding";
import { cleanupExpiredShareLinks, shareOrigin } from "./link";
import { relay_share } from "./relay-client";

const SHORT_CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function generateShortCode(length = 8): string {
  let result = "";
  const maxValidVal = 256 - (256 % SHORT_CODE_CHARS.length);
  const byte = new Uint8Array(1);
  while (result.length < length) {
    crypto.getRandomValues(byte);
    const val = byte[0]!;
    if (val < maxValidVal) {
      result += SHORT_CODE_CHARS[val % SHORT_CODE_CHARS.length];
    }
  }
  return result;
}

/**
 * Seals the export for the recipient's public key. With no recipient, it is encrypted with a
 * random key, which goes into the link fragment so only someone holding the link can read it.
 */
async function sealPedigreeExport(pproJson: string, recipientKey: string): Promise<{ payload: string; keyFragment: string }> {
  const hasKey = recipientKey && recipientKey !== "anonymous";
  if (hasKey) {
    const { sodiumSealBox } = await import("@workspace/crypto");
    return { payload: await sodiumSealBox(pproJson, recipientKey), keyFragment: "" };
  }
  const { generateSymmetricKey, encryptAesGcm, bytesToBase64url } = await import("@workspace/crypto");
  const symKey = generateSymmetricKey();
  const { ciphertext, nonce } = await encryptAesGcm(pproJson, symKey);
  return {
    payload: JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext }),
    keyFragment: `#key=${bytesToBase64url(symKey)}`,
  };
}

/**
 * Relay offline: the encrypted pedigree itself goes into the link, and a short code
 * points to it in this browser.
 */
async function createOfflineShare(token: string, keyFragment: string, relayError: string): Promise<ShareLinkResult> {
  let shortCode = generateShortCode(8);
  while (queryOne<{ short_code: string }>("SELECT short_code FROM share_links WHERE short_code = ? LIMIT 1", [shortCode])) {
    shortCode = generateShortCode(8);
  }
  exec("INSERT INTO share_links (short_code, token) VALUES (?, ?)", [shortCode, token]);

  const { saveDb } = await import("../../db/persistence");
  await saveDb();

  return {
    share_token: token,
    share_url: `${shareOrigin()}/share/${shortCode}#token=${encodeURIComponent(token)}${keyFragment ? `&${keyFragment.slice(1)}` : ""}`,
    delivery: "offline",
    relay_error: relayError,
  };
}

export async function share_pedigree(args: {
  pedigree_id: number;
  recipient_key: string;
}): Promise<ShareLinkResult> {
  try {
    cleanupExpiredShareLinks();
  } catch (err) {
    console.error("Failed to cleanup expired share links", err);
  }

  const pproJson = export_pedigree_ppro({ pedigree_id: args.pedigree_id, exporter_key: args.recipient_key });
  const { payload, keyFragment } = await sealPedigreeExport(pproJson, args.recipient_key);

  const compressed = await compressString(payload);
  const compressedBase64 = toBase64url(bytesToBase64(compressed));

  let relayError: string;
  try {
    const relayResult = await relay_share({ ciphertext: compressedBase64, encrypted_key: "", ttl_hours: 168 });
    return {
      share_token: relayResult.share_token,
      share_url: `${shareOrigin()}/share/${relayResult.share_token}${keyFragment}`,
      revoke_token: relayResult.revoke_token,
      expires_at: relayResult.expires_at,
      delivery: "relay",
    };
  } catch (err) {
    relayError = err instanceof Error ? err.message : String(err);
  }

  return createOfflineShare(compressedBase64, keyFragment, relayError);
}
