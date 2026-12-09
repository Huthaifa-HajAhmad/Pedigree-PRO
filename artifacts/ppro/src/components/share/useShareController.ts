// Gathers the state and actions behind the share dialog, so the view components only render and call them.
import { useState } from "react";
import { useListProfiles } from "@workspace/api-client-react";
import { useActiveShare } from "@/components/share/useActiveShare";
import { useRevokeShare } from "@/components/share/useRevokeShare";
import { useGenerateShare } from "@/components/share/useGenerateShare";
import { useShareClipboard } from "@/components/share/useShareClipboard";
import { emailShareLink, previewShareLink } from "@/components/share/shareLinkActions";
import { describeOfflineShare } from "@/lib/share-error-message";

export function useShareController(pedigreeId: number, backgroundSaveVersion?: (label: string) => Promise<void>) {
  const [recipientKey, setRecipientKey] = useState("");
  const active = useActiveShare(pedigreeId);
  const revoke = useRevokeShare(active.shareData, active.forgetShare);
  const generate = useGenerateShare({
    pedigreeId,
    recipientKey,
    storageKey: active.storageKey,
    backgroundSaveVersion,
    onShareCreated: (share) => {
      active.setShareData(share);
      revoke.clearStatus();
    },
  });
  const { data: profiles } = useListProfiles();
  const ownKey = profiles?.[0]?.public_key;
  const senderName = profiles?.[0]?.display_name ?? "A colleague";
  const shareData = active.shareData;
  const clipboard = useShareClipboard(shareData, ownKey);

  // "Generate another link" drops the stored link and clears the recipient key field.
  const forgetShare = () => {
    active.forgetShare();
    setRecipientKey("");
  };

  return {
    recipientKey,
    setRecipientKey,
    isEncrypted: !!recipientKey.trim(),
    shareData,
    ownKey,
    ...clipboard,
    senderName,
    emailShare: () => shareData && emailShareLink(shareData.shareUrl, senderName),
    previewShare: () => shareData && previewShareLink(shareData.shareUrl),
    forgetShare,
    offlineNotice: shareData?.delivery === "offline" ? describeOfflineShare(shareData.relayError) : null,
    generate,
    revoke,
  };
}

export type ShareController = ReturnType<typeof useShareController>;
