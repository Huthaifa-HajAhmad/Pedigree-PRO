// The "no link yet" view of the share dialog: optional recipient key, then the button that makes a link.
import { Link2, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RecipientKeyField } from "@/components/share/RecipientKeyField";
import type { ShareController } from "@/components/share/useShareController";

export function ShareLinkForm({ share }: { share: ShareController }) {
  const { generate, revoke } = share;

  return (
    <div className="space-y-4">
      <RecipientKeyField share={share} />

      {revoke.revokeSuccess && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400">
          <Check className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span className="text-xs font-medium">
            Previous sharing link successfully revoked and deleted from the relay service.
          </span>
        </div>
      )}

      <Button
        variant="default"
        onClick={generate.generate}
        disabled={generate.isPending || generate.cooldown}
        className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold"
      >
        {generate.isPending ? (
          <span className="flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            {share.isEncrypted ? "Encrypting..." : "Generating..."}
          </span>
        ) : (
          <span className="flex items-center justify-center gap-1.5">
            <Link2 className="w-4 h-4" />
            {share.isEncrypted ? "Generate Encrypted Link" : "Generate Share Link"}
          </span>
        )}
      </Button>
    </div>
  );
}
