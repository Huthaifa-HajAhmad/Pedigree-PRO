// The "link ready" view of the share dialog: the URL, its expiry, the action buttons and the notes below them.
import { useMemo } from "react";
import { Link2, Clock, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActiveShareRecord } from "@/components/share/activeShareStorage";
import type { ShareController } from "@/components/share/useShareController";
import { ShareActionButtons } from "@/components/share/ShareActionButtons";
import { ShareActionsGuide } from "@/components/share/ShareActionsGuide";
import { OfflineShareNotice } from "@/components/share/OfflineShareNotice";

function formatExpiry(expiresAt: string | undefined): string {
  if (expiresAt) {
    return new Date(expiresAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function ActiveShareView({ shareData, share }: { shareData: ActiveShareRecord; share: ShareController }) {
  const expiryDate = useMemo(() => formatExpiry(shareData.expiresAt), [shareData.expiresAt]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 p-3 bg-muted border border-border rounded-lg font-mono text-xs">
        <Link2 className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
        <span className="flex-1 truncate text-primary" title={shareData.shareUrl}>{shareData.shareUrl}</span>
      </div>

      {share.offlineNotice && <OfflineShareNotice notice={share.offlineNotice} />}

      {/* Share Link Expiry Indicator */}
      <div className="text-[10px] text-muted-foreground flex items-center gap-1 px-1">
        <Clock className="w-3 h-3 text-slate-400" />
        <span>Link expires in 7 days ({expiryDate})</span>
      </div>

      <ShareActionButtons share={share} />

      <div className="flex justify-end">
        <Button
          variant="link"
          size="sm"
          onClick={share.forgetShare}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Generate another link
        </Button>
      </div>

      {share.revoke.revokeError && (
        <div className="flex items-start gap-2 px-3 py-2 rounded-lg border border-destructive/30 bg-destructive/5 text-destructive">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <div className="text-xs">
            <p className="font-bold">Failed to revoke link</p>
            <p className="opacity-80 mt-0.5">{share.revoke.revokeError}</p>
          </div>
        </div>
      )}

      <ShareActionsGuide />
    </div>
  );
}
