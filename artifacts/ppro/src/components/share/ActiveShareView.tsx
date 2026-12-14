import { AlertTriangle, Check, Clock, Copy, ExternalLink, Info, Link2, Loader2, Mail, ShieldX } from "lucide-react";
import { formatRemainingExpiry, type ActiveShareRecord } from "./share-storage";
import { Button } from "@/components/ui/button";

interface ActiveShareViewProps {
  shareData: ActiveShareRecord;
  relayCopied: boolean;
  isRevoking: boolean;
  revokeError: string | null;
  onCopyUrl: () => void;
  onEmail: () => void;
  onPreview: () => void;
  onRevoke: () => void;
  onCreateAnother: () => void;
}

export function ActiveShareView({
  shareData,
  relayCopied,
  isRevoking,
  revokeError,
  onCopyUrl,
  onEmail,
  onPreview,
  onRevoke,
  onCreateAnother,
}: ActiveShareViewProps) {
  const expiryText = formatRemainingExpiry(shareData.expiresAt);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5 font-mono text-xs">
        <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
        <span className="flex-1 truncate text-foreground" title={shareData.shareUrl}>
          {shareData.shareUrl}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground px-0.5">
        <span className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{expiryText}</span>
        </span>
        <button
          type="button"
          onClick={onCreateAnother}
          className="text-xs font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 cursor-pointer"
        >
          Generate another link
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Button type="button" variant="default" size="sm" onClick={onCopyUrl}>
          {relayCopied ? (
            <Check className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          )}
          {relayCopied ? "Copied" : "Copy URL"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onEmail}>
          <Mail className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          Email
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onPreview}>
          <ExternalLink className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          Preview
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRevoke}
          disabled={isRevoking}
          className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
        >
          {isRevoking ? (
            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" aria-hidden="true" />
          ) : (
            <ShieldX className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
          )}
          Revoke
        </Button>
      </div>

      {revokeError && (
        <div
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Failed to revoke link</p>
            <p className="text-muted-foreground mt-0.5">{revokeError}</p>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground space-y-1.5 leading-relaxed">
        <div className="font-medium text-foreground flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
          <span>Zero-knowledge relay privacy</span>
        </div>
        <ul className="space-y-1 list-disc pl-4 text-[11px]">
          <li>The relay stores only client-encrypted ciphertext and cannot read clinical data.</li>
          <li>Preview opens the link in a new tab so you can inspect the recipient view.</li>
          <li>Revoke deletes the encrypted payload from the relay immediately.</li>
        </ul>
      </div>
    </div>
  );
}
