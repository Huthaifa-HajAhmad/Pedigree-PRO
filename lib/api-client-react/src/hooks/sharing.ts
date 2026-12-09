/** React Query hooks for share links: create, open, and read a share for the share page. */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { listProfiles } from "../backend-client/profiles";
import { exportPedigreePpro } from "../backend-client/pedigrees";
import { decodeSharedPedigree, importShared, relayShare, sharePedigree } from "../backend-client/sharing";
import type { ShareLinkResult, SharedPedigreeView } from "../backend-client/sharing";
import { getShareFragment } from "../share-fragment";
import { queryKeys } from "./query-keys";

export function useSharePedigree() {
  return useMutation({
    mutationFn: async ({
      pedigreeId,
      recipientKey,
    }: {
      pedigreeId: number;
      recipientKey: string;
    }): Promise<ShareLinkResult> => {
      const { detectApiMode } = await import("../adapter");
      const mode = detectApiMode();

      if (mode === "browser") {
        return sharePedigree(pedigreeId, recipientKey);
      }

      return createDesktopShareLink(pedigreeId, recipientKey);
    },
  });
}

/**
 * Desktop share link. The Rust share_pedigree command only returns raw JSON, so the
 * full sharing flow runs here: export, compress, encrypt, then upload to the relay.
 */
async function createDesktopShareLink(pedigreeId: number, recipientKey: string): Promise<ShareLinkResult> {
  const pproJson = await exportPedigreePpro(pedigreeId, recipientKey);

  let payload: string;
  let keyFragment = "";
  const hasKey = recipientKey && recipientKey !== "anonymous";
  if (hasKey) {
    const { sodiumSealBox } = await import("@workspace/crypto");
    payload = await sodiumSealBox(pproJson, recipientKey);
  } else {
    const { generateSymmetricKey, encryptAesGcm, bytesToBase64url } = await import("@workspace/crypto");
    const symKey = generateSymmetricKey();
    const { ciphertext, nonce } = await encryptAesGcm(pproJson, symKey);
    payload = JSON.stringify({ v: "symmetric-gcm", nonce, ciphertext });
    keyFragment = `#key=${bytesToBase64url(symKey)}`;
  }

  const { compressString, toBase64url, bytesToBase64 } = await import("@workspace/browser-backend");
  const compressed = await compressString(payload);
  const compressedBase64 = toBase64url(bytesToBase64(compressed));

  try {
    const { share_token, revoke_token, expires_at } = await relayShare(compressedBase64, "", 168);
    return {
      share_token,
      share_url: `https://pedigree-pro.pages.dev/share/${share_token}${keyFragment}`,
      revoke_token,
      expires_at,
      delivery: "relay",
    };
  } catch (error) {
    // Relay offline — the encrypted pedigree itself goes into the link fragment
    const token = compressedBase64;
    return {
      share_token: token,
      share_url: `https://pedigree-pro.pages.dev/share/${encodeURIComponent(token)}${keyFragment}`,
      delivery: "offline",
      relay_error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function useImportShared() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (shareToken: string) => {
      const { detectApiMode } = await import("../adapter");
      const mode = detectApiMode();

      let importerKey: string | undefined;
      try {
        // The first profile is the active one, the same rule the rest of the app uses.
        const profiles = await listProfiles();
        importerKey = profiles[0]?.public_key;
      } catch { /* ignore */ }

      if (mode === "browser") {
        const backend = await import("@workspace/browser-backend");
        await backend.initDb();

        return backend.import_shared({
          share_token: shareToken,
          fallback_token: getShareFragment(),
          importer_key: importerKey
        });
      }

      // Desktop: the Rust backend opens relay and offline links alike, using the profile keys it holds.
      return importShared(shareToken, importerKey, getShareFragment());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useGetSharedPedigree(token: string) {
  return useQuery<SharedPedigreeView>({
    queryKey: ["shared", token],
    queryFn: async () => {
      const { detectApiMode } = await import("../adapter");
      const mode = detectApiMode();

      if (mode === "browser") {
        const backend = await import("@workspace/browser-backend");
        await backend.initDb();

        return backend.decode_shared_pedigree({
          share_token: token,
          fallback_token: getShareFragment(),
        });
      }

      // Desktop: the Rust backend reads relay and offline links alike.
      return decodeSharedPedigree(token, getShareFragment());
    },
    enabled: !!token,
  });
}
