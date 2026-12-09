// Asks the relay for a new share link (encrypted when a recipient key is given), and remembers it for this pedigree.
import { useState } from "react";
import { useSharePedigree } from "@workspace/api-client-react";
import { saveActiveShare, type ActiveShareRecord } from "@/components/share/activeShareStorage";
import { isTauriDesktop } from "@/components/share/shareLinkActions";

const PUBLIC_APP_URL = import.meta.env.VITE_PUBLIC_APP_URL ?? "https://pedigree-pro.pages.dev";

interface ShareResponse {
  share_token: string;
  share_url?: string;
  revoke_token?: string;
  expires_at?: string;
  delivery: "relay" | "offline";
  relay_error?: string;
}

function buildShareUrl(data: ShareResponse): string {
  if (data.share_url) return data.share_url;
  return isTauriDesktop()
    ? `${PUBLIC_APP_URL}/share/${data.share_token}`
    : `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/share/${data.share_token}`;
}

function toActiveShare(data: ShareResponse): ActiveShareRecord {
  // Prefer authoritative server expiration timestamp; fallback to +7 days for offline shares
  const expiresAt = data.expires_at || (() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString();
  })();
  return {
    token: data.share_token,
    shareUrl: buildShareUrl(data),
    revokeToken: data.revoke_token,
    expiresAt,
    delivery: data.delivery,
    relayError: data.relay_error,
  };
}

interface UseGenerateShareOptions {
  pedigreeId: number;
  recipientKey: string;
  storageKey: string;
  backgroundSaveVersion?: (label: string) => Promise<void>;
  onShareCreated: (share: ActiveShareRecord) => void;
}

export function useGenerateShare({
  pedigreeId,
  recipientKey,
  storageKey,
  backgroundSaveVersion,
  onShareCreated,
}: UseGenerateShareOptions) {
  const [cooldown, setCooldown] = useState(false);
  const shareMutation = useSharePedigree();

  const generate = async () => {
    if (cooldown) return;
    setCooldown(true);
    setTimeout(() => setCooldown(false), 2000);

    const key = recipientKey.trim();
    if (backgroundSaveVersion) {
      await backgroundSaveVersion("Auto-saved before Link Sharing");
    }
    shareMutation.mutate(
      { pedigreeId, recipientKey: key },
      {
        onSuccess: (data: ShareResponse) => {
          // Note: Storing under ppro:active_share:${pedigreeId} preserves the most recent active
          // share for this pedigree so the clinician can return and revoke it within the TTL window.
          const activeShare = toActiveShare(data);
          void saveActiveShare(storageKey, activeShare);
          onShareCreated(activeShare);
        },
      }
    );
  };

  return {
    generate,
    cooldown,
    isPending: shareMutation.isPending,
    isError: shareMutation.isError,
    error: shareMutation.error,
  };
}
