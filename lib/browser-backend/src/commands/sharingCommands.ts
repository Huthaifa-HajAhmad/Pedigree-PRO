import { listProfilePrivateKeys } from "../crypto-store";
import { exec, queryOne, saveDb } from "../db";
import { buildPproExport, import_pedigree_native } from "./importExportCommands";
import { relay_receive } from "./relayCommands";
import { readSharedPedigree, viewSharedPedigree, type ShareAccess, type ShareLinkParts } from "./shareReader";
import type { Pedigree, SharedPedigreeView, ShareEventInput } from "./types";

const browserAccess: ShareAccess = {
  receive: (token) => relay_receive({ share_token: token }),
  privateKeys: listProfilePrivateKeys,
};

/**
 * Builds the JSON that goes into a share link. The caller encrypts it.
 * Earlier versions are left out unless asked for, because the sender does not
 * see them on the chart being shared.
 */
export function share_pedigree(args: {
  pedigree_id: number;
  exporter_key: string;
  sender_name?: string;
  include_versions?: boolean;
}): string {
  const doc = buildPproExport(args);
  if (!args.include_versions) doc.pedigree!.version_history = [];
  doc.provenance.exported_by_name = args.sender_name;
  return JSON.stringify(doc);
}

/** Adds a line to the share log, the audit trail of who shared what. */
export async function log_share_event(args: ShareEventInput): Promise<void> {
  exec("INSERT INTO share_log (pedigree_id, action, recipient_public_key, encrypted_by_key) VALUES (?, ?, ?, ?)", [
    args.pedigree_id,
    args.action,
    args.recipient_public_key ?? null,
    args.encrypted_by_key,
  ]);
  await saveDb();
}

/**
 * Older versions could make links without the relay: `/share/<8 characters>#token=<whole pedigree>`.
 * The 8 characters are also known in the browser that made the link.
 */
function resolveLink(shareToken: string, fragment?: string): ShareLinkParts {
  if (!/^[A-Za-z0-9]{8}$/.test(shareToken)) return { token: shareToken, fragment };
  const stored = queryOne<{ token: string }>("SELECT token FROM share_links WHERE short_code = ?", [shareToken]);
  return { token: new URLSearchParams(fragment ?? "").get("token") ?? stored?.token ?? shareToken, fragment };
}

export async function import_shared(args: {
  share_token: string;
  importer_key?: string;
  fallback_token?: string;
}): Promise<Pedigree> {
  const json = await readSharedPedigree(resolveLink(args.share_token, args.fallback_token), browserAccess);
  return import_pedigree_native({ path: json, importer_key: args.importer_key ?? "imported" });
}

export async function decode_shared_pedigree(args: {
  share_token: string;
  fallback_token?: string;
}): Promise<SharedPedigreeView> {
  return viewSharedPedigree(resolveLink(args.share_token, args.fallback_token), browserAccess);
}
