// The row of buttons under a ready share link: copy, email, preview and revoke.
import { Copy, Check, Mail, ExternalLink, ShieldX, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShareController } from "@/components/share/useShareController";

export function ShareActionButtons({ share }: { share: ShareController }) {
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={share.copyShareUrl} className="flex-1 font-bold">
        {share.relayCopied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
        {share.relayCopied ? "Copied!" : "Copy URL"}
      </Button>
      <Button variant="outline" size="sm" onClick={share.emailShare} className="flex-1 font-bold">
        <Mail className="w-3.5 h-3.5 mr-1" />
        Email
      </Button>
      <Button variant="outline" size="sm" onClick={share.previewShare} className="flex-1 font-bold">
        <ExternalLink className="w-3.5 h-3.5 mr-1" />
        Preview
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={share.revoke.revoke}
        disabled={share.revoke.isRevoking}
        className="font-bold text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/20 hover:border-destructive/30"
      >
        {share.revoke.isRevoking ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <ShieldX className="w-3.5 h-3.5 mr-1" />
        )}
        Revoke
      </Button>
    </div>
  );
}
