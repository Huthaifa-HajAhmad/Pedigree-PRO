/** Share links: create one, open one, read one for the share page, and the relay that holds encrypted shares. */

import { apiCall } from "../adapter";
import type { PedigreeImportResult } from "./pedigrees";

export interface ShareResult {
  share_token: string;
  share_url: string;
  revoke_token?: string;
  expires_at?: string;
}

/** A created share link, and how it was delivered. */
export interface ShareLinkResult extends ShareResult {
  /** "relay": the relay holds the encrypted pedigree. "offline": the link itself holds it. */
  delivery: "relay" | "offline";
  /** Why the relay was not used. Set only for an offline link. */
  relay_error?: string;
}

/** What the share page shows for a link. */
export interface SharedPedigreeView {
  title: string;
  canvas_data: string | null;
  notes: string | null;
  updated_at: string;
  encrypted: boolean;
  decryptError?: string;
}

export function sharePedigree(pedigreeId: number, recipientKey: string): Promise<ShareLinkResult> {
  return apiCall<ShareLinkResult>("share_pedigree", { pedigree_id: pedigreeId, recipient_key: recipientKey });
}

/**
 * Opens a share link (relay or offline) and imports the pedigree it carries.
 * @param fallbackToken The URL fragment of the link, which holds the offline token and key.
 */
export function importShared(
  shareToken: string,
  importerKey?: string,
  fallbackToken?: string
): Promise<PedigreeImportResult> {
  return apiCall<PedigreeImportResult>("import_shared", {
    share_token: shareToken,
    importer_key: importerKey,
    fallback_token: fallbackToken,
  });
}

/** Reads a share link for the share page without importing it. */
export function decodeSharedPedigree(shareToken: string, fallbackToken?: string): Promise<SharedPedigreeView> {
  return apiCall<SharedPedigreeView>("decode_shared_pedigree", {
    share_token: shareToken,
    fallback_token: fallbackToken,
  });
}

export function relayShare(ciphertext: string, encryptedKey: string, ttlHours?: number): Promise<ShareResult> {
  return apiCall<ShareResult>("relay_share", { ciphertext, encrypted_key: encryptedKey, ttl_hours: ttlHours });
}

export function relayRevoke(shareToken: string, revokeToken?: string): Promise<void> {
  return apiCall<void>("relay_revoke", { share_token: shareToken, revoke_token: revokeToken });
}
