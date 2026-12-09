// Copy actions for the share dialog: the share link and the person's own sharing key.
import { useCopyFeedback } from "@/hooks/use-copy-feedback";

export function useShareClipboard(shareData: { shareUrl: string } | null, ownKey: string | undefined) {
  const relay = useCopyFeedback();
  const myKey = useCopyFeedback();

  const copyShareUrl = async () => {
    if (shareData) await relay.copy(shareData.shareUrl);
  };

  const copyOwnKey = async () => {
    if (ownKey) await myKey.copy(ownKey);
  };

  return { relayCopied: relay.copied, copyShareUrl, myKeyCopied: myKey.copied, copyOwnKey };
}
