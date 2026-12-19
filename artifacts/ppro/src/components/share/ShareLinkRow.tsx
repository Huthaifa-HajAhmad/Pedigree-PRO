import { useListColleagues, useRevokeShareLink } from "@workspace/api-client-react";
import { AlertTriangle, Check, Clock, Copy, ExternalLink, Link2, Loader2, Lock, Mail, ShieldX, X } from "lucide-react";
import { isSelfContained, type ShareLinkRecord } from "./share-storage";
import { buildShareEmailUrl, formatRemainingExpiry, openShareExternalUrl } from "./share-utils";
import { useCopyFeedback } from "./use-copy-feedback";
import { Button } from "@/components/ui/button";
import { formatKeyFingerprint } from "@/lib/dashboard-utils";

interface ShareLinkRowProps {
  pedigreeId: number;
  link: ShareLinkRecord;
  sender: { key: string; name?: string };
  onRemoved: (token: string, notice: string) => void;
}

function describeExpiry(link: ShareLinkRecord): string {
  if (isSelfContained(link)) return "Never expires and cannot be revoked";
  return link.expiresAt ? formatRemainingExpiry(link.expiresAt) : "Expiry date unknown";
}

function describeRecipient(link: ShareLinkRecord, name: string | undefined): string {
  if (name) return `Only for ${name}`;
  return link.recipientKey ? `Only for key ${formatKeyFingerprint(link.recipientKey)}` : "Anyone with the link";
}

/** One active share link, with its own expiry and its own Revoke button. */
export function ShareLinkRow({ pedigreeId, link, sender, onRemoved }: ShareLinkRowProps) {
  const { copied, copy } = useCopyFeedback();
  const revoke = useRevokeShareLink();
  const { data: colleagues } = useListColleagues();
  const recipientName = colleagues?.find((c) => link.recipientKey && c.public_key === link.recipientKey)?.display_name;
  const selfContained = isSelfContained(link);

  const handleRevoke = () =>
    revoke.mutate(
      {
        pedigreeId,
        token: link.token,
        revokeToken: link.revokeToken,
        recipientKey: link.recipientKey,
        senderKey: sender.key,
      },
      {
        onSuccess: (result) =>
          onRemoved(
            link.token,
            result === "revoked"
              ? "Link revoked. It can no longer be opened."
              : "That link had already expired or been revoked.",
          ),
      },
    );

  return (
    <li className="rounded-lg border border-border bg-card p-3.5 space-y-3" data-testid="share-link-row">
      <div className="flex items-start gap-2.5">
        {link.recipientKey ? (
          <Lock className="w-4 h-4 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        ) : (
          <Link2 className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-xs font-medium text-foreground">{describeRecipient(link, recipientName)}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground" title={link.shareUrl}>
            {link.shareUrl}
          </p>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              {describeExpiry(link)}
              {link.createdAt && ` · Created ${new Date(link.createdAt).toLocaleDateString()}`}
            </span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => void copy(link.shareUrl)}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            void openShareExternalUrl(buildShareEmailUrl(sender.name ?? "A colleague", link.shareUrl), "location")
          }
        >
          <Mail aria-hidden="true" />
          Email
        </Button>
        {!link.recipientKey && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void openShareExternalUrl(link.shareUrl, "tab")}
          >
            <ExternalLink aria-hidden="true" />
            Preview
          </Button>
        )}
        {selfContained ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onRemoved(link.token, "Removed from this list. The link itself still works.")}
          >
            <X aria-hidden="true" />
            Remove from list
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRevoke}
            disabled={revoke.isPending}
            className="text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
          >
            {revoke.isPending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <ShieldX aria-hidden="true" />
            )}
            Revoke
          </Button>
        )}
      </div>

      {selfContained && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          An older version made this link without the sharing service. It holds the whole pedigree, so anyone who has it
          can always open it.
        </p>
      )}
      {revoke.isError && (
        <p className="flex items-start gap-1.5 text-xs text-destructive" role="alert">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
          The link still works. {revoke.error.message}
        </p>
      )}
    </li>
  );
}
