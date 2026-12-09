/** Opens a share link and imports the pedigree it carries into this library. */

import { import_pedigree_native } from "../import-pedigree-native";
import type { PedigreeImportResult } from "../types";
import { decodeLocalToken } from "./encoding";
import { extractKeyFromLocationOrFallback, looksLikeRelayToken, resolveShareToken } from "./link";
import { DamagedShareError, decryptSharedRaw } from "./payload";
import { fetchRelayRaw, RELAY_UNREACHABLE_MESSAGE, SHARE_CONSUMED_REASON, SHARE_EXPIRED_REASON } from "./relay-client";
import type { RelayFetch } from "./relay-client";

export async function import_shared(args: { share_token: string; importer_key?: string; fallback_token?: string }): Promise<PedigreeImportResult> {
  const symKey = extractKeyFromLocationOrFallback(args.fallback_token);
  const token = resolveShareToken(args.share_token, args.fallback_token);
  if (token === null) throw new Error("Invalid share link: short code not found");

  const relay: RelayFetch = looksLikeRelayToken(token) ? await fetchRelayRaw(token) : { status: "unavailable" };
  if (relay.status === "expired") throw new Error(SHARE_EXPIRED_REASON);
  if (relay.status === "consumed") throw new Error(SHARE_CONSUMED_REASON);
  if (relay.status === "unreachable") throw new Error(RELAY_UNREACHABLE_MESSAGE);
  if (relay.status === "damaged") throw new DamagedShareError();
  const raw = relay.status === "payload" ? relay.raw : await decodeLocalToken(token);
  if (raw === null) throw new DamagedShareError();

  const decrypted = await decryptSharedRaw(raw, symKey);
  return import_pedigree_native({ path: decrypted, importer_key: args.importer_key });
}
