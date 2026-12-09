/** Reads a share link for the share page: decodes it and shows the pedigree, or the reason it cannot be shown. */

import type { PproExport, SharedPedigreeView } from "../types";
import { decodeLocalToken } from "./encoding";
import { extractKeyFromLocationOrFallback, looksLikeRelayToken, resolveShareToken } from "./link";
import { DAMAGED_SHARE_MESSAGE, DamagedShareError, decryptSharedRaw } from "./payload";
import { fetchRelayRaw, RELAY_UNREACHABLE_MESSAGE } from "./relay-client";
import type { RelayFetch } from "./relay-client";

const SHORT_CODE_NOT_FOUND_MESSAGE =
  "Short code not found in this browser's database. This share link was generated on a different device or in a private/incognito session. Open it in the same browser where it was created, or ask the sender to use File → Export for cross-device transfer.";
/** Shown on the share page when the relay no longer holds the share. Same text as the desktop build. */
const SHARE_EXPIRED_VIEW_MESSAGE = "This share link has expired or was not found. Ask the sender for a new link.";
/** Shown when a share was already opened (HTTP 410). Same text as the desktop build. */
const SHARE_CONSUMED_VIEW_MESSAGE = "This share link has already been opened and can't be used again. Ask the sender for a new link.";

function parsePproForView(raw: string): Omit<SharedPedigreeView, "encrypted" | "decryptError"> | null {
  try {
    const data: PproExport = JSON.parse(raw);
    if (data.format_version !== "1.0" || data.export_type !== "pedigree" || !data.pedigree) {
      return null;
    }
    const ped = data.pedigree;
    const canvasStr = ped.canvas_data ? JSON.stringify(ped.canvas_data) : null;
    return {
      title: ped.title,
      canvas_data: canvasStr,
      notes: ped.notes ?? null,
      updated_at: data.provenance?.exported_at ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function errorView(message: string, encrypted: boolean): SharedPedigreeView {
  return {
    title: "",
    canvas_data: null,
    notes: null,
    updated_at: new Date().toISOString(),
    encrypted,
    decryptError: message,
  };
}

/** Turns a decrypted payload into a read-only view, or reports why it could not be shown. */
async function viewFromRaw(raw: string, symKey?: string): Promise<SharedPedigreeView> {
  try {
    const decrypted = await decryptSharedRaw(raw, symKey);
    const view = parsePproForView(decrypted);
    if (view) return { ...view, encrypted: false };
  } catch (err) {
    // A damaged link cannot be fixed with a key, so it is not shown as an encrypted share.
    return errorView(err instanceof Error ? err.message : "Unable to decrypt share", !(err instanceof DamagedShareError));
  }
  return errorView("The shared data could not be read as a pedigree.", true);
}

export async function decode_shared_pedigree(args: {
  share_token: string;
  fallback_token?: string;
}): Promise<SharedPedigreeView> {
  const symKey = extractKeyFromLocationOrFallback(args.fallback_token);
  const token = resolveShareToken(args.share_token, args.fallback_token);
  if (token === null) return errorView(SHORT_CODE_NOT_FOUND_MESSAGE, false);

  const relay: RelayFetch = looksLikeRelayToken(token) ? await fetchRelayRaw(token) : { status: "unavailable" };
  if (relay.status === "expired") return errorView(SHARE_EXPIRED_VIEW_MESSAGE, false);
  if (relay.status === "consumed") return errorView(SHARE_CONSUMED_VIEW_MESSAGE, false);
  if (relay.status === "unreachable") return errorView(RELAY_UNREACHABLE_MESSAGE, false);
  if (relay.status === "damaged") return errorView(DAMAGED_SHARE_MESSAGE, false);
  if (relay.status === "payload") return viewFromRaw(relay.raw, symKey);

  const raw = await decodeLocalToken(token);
  if (raw === null) return errorView(DAMAGED_SHARE_MESSAGE, false);
  return viewFromRaw(raw, symKey);
}
