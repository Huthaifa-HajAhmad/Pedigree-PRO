import { inviteUrl, openInviteOf, type Colleague, type InviteReply } from "@workspace/api-client-react";
import { Check, Clock, Copy, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { formatRemainingExpiry, shareAppUrl } from "@/components/share/share-utils";
import { useCopyFeedback } from "@/components/share/use-copy-feedback";
import { Button } from "@/components/ui/button";

interface ColleagueRowProps {
  colleague: Colleague;
  /** The sharing key of my current profile. */
  ownKey: string;
  /** Result of the last look for an answer to an open invite. */
  inviteStatus?: InviteReply["status"];
  onCompare: () => void;
  onRemove: () => void;
}

function describe(colleague: Colleague, ownKey: string, inviteStatus: InviteReply["status"] | undefined) {
  const invite = openInviteOf(colleague);
  if (colleague.own_key !== ownKey) {
    return {
      icon: ShieldAlert,
      tone: "text-destructive",
      text: "Connected with an earlier profile of yours. Send a new invite, so you can open what they send you.",
    };
  }
  if (!invite) {
    return colleague.verified
      ? { icon: ShieldCheck, tone: "text-primary", text: "Connected. Codes compared." }
      : { icon: ShieldAlert, tone: "text-amber-600 dark:text-amber-400", text: "Connected. Codes not compared yet." };
  }
  if (inviteStatus === "unreadable") {
    return {
      icon: ShieldAlert,
      tone: "text-destructive",
      text: "The answer to this invite could not be read. Remove it and send a new one.",
    };
  }
  if (inviteStatus === "expired" || Date.parse(invite.expiresAt) <= Date.now()) {
    return { icon: Clock, tone: "", text: "This invite has expired. Remove it and send a new one." };
  }
  return { icon: Clock, tone: "", text: `Waiting for an answer. ${formatRemainingExpiry(invite.expiresAt)}` };
}

export function ColleagueRow({ colleague, ownKey, inviteStatus, onCompare, onRemove }: ColleagueRowProps) {
  const { copied, copy } = useCopyFeedback();
  const invite = openInviteOf(colleague);
  const { icon: Icon, tone, text } = describe(colleague, ownKey, inviteStatus);
  const name = colleague.display_name;

  return (
    <li data-testid="colleague-row" className="flex flex-wrap items-center gap-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-56">
        <p className="truncate text-sm font-medium text-foreground">{name}</p>
        <p className="mt-0.5 flex items-start gap-1.5 text-xs text-muted-foreground">
          <Icon className={`w-3.5 h-3.5 mt-px shrink-0 ${tone}`} aria-hidden="true" />
          {text}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {invite ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copy(inviteUrl(shareAppUrl(), invite))}
            aria-label={`Copy invite link for ${name}`}
          >
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy invite"}
          </Button>
        ) : (
          <Button type="button" variant={colleague.verified ? "outline" : "default"} size="sm" onClick={onCompare}>
            {colleague.verified ? "Show code" : "Compare codes"}
          </Button>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} aria-label={`Remove ${name}`}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
