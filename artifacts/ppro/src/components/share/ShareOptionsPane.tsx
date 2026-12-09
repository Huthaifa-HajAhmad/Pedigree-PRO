// The right-hand side of the share dialog: the heading, the security label, the current view, and the close button.
import { Shield, ShieldAlert } from "lucide-react";
import { DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { describeShareError } from "@/lib/share-error-message";
import { ShareLinkForm } from "@/components/share/ShareLinkForm";
import { ActiveShareView } from "@/components/share/ActiveShareView";
import { ShareErrorNotice } from "@/components/share/ShareErrorNotice";
import type { ShareController } from "@/components/share/useShareController";

interface ShareOptionsPaneProps {
  share: ShareController;
  onClose: () => void;
}

export function ShareOptionsPane({ share, onClose }: ShareOptionsPaneProps) {
  const shareErrorDetail = share.generate.isError ? describeShareError(share.generate.error, share.isEncrypted) : null;
  const securityLabel = share.isEncrypted
    ? "Recipient-encrypted (Ed25519 sealed box) — only matching profile key can decrypt"
    : "Zero-knowledge link (AES-256-GCM) — encrypted client-side, key in URL fragment";

  return (
    <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto">
      <div className="space-y-6">
        <div>
          <DialogTitle className="text-lg font-bold text-foreground">Share & Collaborate</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-0.5">
            Generate a secure URL to share this pedigree via a zero-knowledge cloud relay (expires in 7 days).
          </DialogDescription>
        </div>

        <div className="space-y-4">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium border ${share.isEncrypted ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400" : "border-warning/30 bg-warning/5 text-warning"}`}>
            {share.isEncrypted ? <Shield className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
            {securityLabel}
          </div>

          {!share.shareData ? (
            <ShareLinkForm share={share} />
          ) : (
            <ActiveShareView shareData={share.shareData} share={share} />
          )}

          {share.generate.isError && shareErrorDetail && <ShareErrorNotice detail={shareErrorDetail} />}
        </div>
      </div>

      <div className="mt-6 flex justify-end border-t border-border/40 pt-4 flex-shrink-0">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
        >
          Close
        </Button>
      </div>
    </div>
  );
}
