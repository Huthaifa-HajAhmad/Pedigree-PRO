import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ShareAccess, SharedPedigreeView, ShareLinkParts } from "@workspace/browser-backend";
import { apiCall, detectApiMode } from "./adapter";
import { importPedigreeFromJson, listProfilePrivateKeys, listProfiles, relayReceive } from "./backend-client";
import { queryKeys } from "./hooks";
import { createShareLink, revokeShareLink } from "./share-create";
import { getShareFragment, rememberShareFragment } from "./share-fragment";

/** The desktop app reaches the relay through Rust and keeps private keys in the OS keychain. */
const desktopAccess: ShareAccess = { receive: relayReceive, privateKeys: listProfilePrivateKeys };

function desktopLink(token: string): ShareLinkParts {
  const fragment = getShareFragment(token);
  return { token: new URLSearchParams(fragment ?? "").get("token") ?? token, fragment };
}

export function useCreateShareLink() {
  return useMutation({ mutationFn: createShareLink });
}

export function useRevokeShareLink() {
  return useMutation({ mutationFn: revokeShareLink });
}

/** Prepares a pasted share or invite link, so its page can open it at `/share/<token>` or `/invite/<token>`. */
export function useOpenShareLink() {
  const queryClient = useQueryClient();
  return ({ token, fragment }: ShareLinkParts) => {
    rememberShareFragment(token, fragment);
    queryClient.removeQueries({ queryKey: queryKeys.shared(token) });
    queryClient.removeQueries({ queryKey: queryKeys.invite(token) });
  };
}

async function viewShare(token: string): Promise<SharedPedigreeView> {
  const backend = await import("@workspace/browser-backend");
  if (detectApiMode() === "tauri") return backend.viewSharedPedigree(desktopLink(token), desktopAccess);
  await backend.initDb();
  return backend.decode_shared_pedigree({ share_token: token, fallback_token: getShareFragment(token) });
}

export function useGetSharedPedigree(token: string) {
  return useQuery<SharedPedigreeView>({
    queryKey: queryKeys.shared(token),
    queryFn: () => viewShare(token),
    enabled: !!token,
  });
}

async function importShare(token: string) {
  const importerKey = (await listProfiles())[0]?.public_key;
  if (detectApiMode() === "tauri") {
    const { readSharedPedigree } = await import("@workspace/browser-backend");
    return importPedigreeFromJson(
      await readSharedPedigree(desktopLink(token), desktopAccess),
      importerKey ?? "imported",
    );
  }
  const saved = await apiCall("import_shared", {
    share_token: token,
    fallback_token: getShareFragment(token),
    importer_key: importerKey,
  });
  if ("ciphertext" in saved) throw new Error("Unexpected relay payload in browser import_shared");
  return saved;
}

export function useImportShared() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importShare,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      void queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}
