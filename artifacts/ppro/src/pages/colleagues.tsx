import { useInviteReplies, useListColleagues, useListProfiles, type Colleague } from "@workspace/api-client-react";
import { Contact, UserPlus } from "lucide-react";
import { useState } from "react";
import { ColleagueRow } from "@/components/colleagues/ColleagueRow";
import { CompareCodeDialog } from "@/components/colleagues/CompareCodeDialog";
import { InviteColleagueDialog } from "@/components/colleagues/InviteColleagueDialog";
import { RemoveColleagueDialog } from "@/components/colleagues/RemoveColleagueDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

type OpenWindow = { kind: "compare" | "remove"; colleague: Colleague } | { kind: "invite" } | null;

export default function Colleagues() {
  const { data: colleagues, isLoading, isError } = useListColleagues();
  const { data: profiles } = useListProfiles();
  const replies = useInviteReplies(({ name, theirName }) =>
    toast({
      title: `${name} is connected`,
      description: `The invite was accepted by “${theirName}”. Compare codes by phone to be sure it is them.`,
    }),
  );
  const [openWindow, setOpenWindow] = useState<OpenWindow>(null);
  const own = { key: profiles?.[0]?.public_key ?? "", name: profiles?.[0]?.display_name ?? "" };
  const close = () => setOpenWindow(null);

  return (
    <section className="p-6">
      <PageHeader
        icon={Contact}
        title="Colleagues"
        subtitle="People you can send pedigrees that only they can open"
        actions={
          <Button onClick={() => setOpenWindow({ kind: "invite" })} disabled={!own.key}>
            <UserPlus aria-hidden="true" />
            Add colleague
          </Button>
        }
      />

      {replies.isError && (
        <p role="status" className="mb-3 text-xs text-muted-foreground">
          The app could not check if your invites were accepted. {replies.error.message}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-card surface-raised">
        {(isLoading || !profiles) && <p className="p-5 text-sm text-muted-foreground">Loading…</p>}
        {isError && (
          <p role="alert" className="p-5 text-sm text-destructive">
            Your colleagues could not be loaded. Restart the app if this keeps happening.
          </p>
        )}
        {colleagues?.length === 0 && (
          <EmptyState
            icon={Contact}
            title="No colleagues yet"
            description="Send someone an invite link. When they accept, you can choose them by name in the Share window."
          />
        )}
        {profiles && Boolean(colleagues?.length) && (
          <ul aria-label="Colleagues" className="divide-y divide-border">
            {colleagues?.map((colleague) => (
              <ColleagueRow
                key={colleague.id}
                colleague={colleague}
                ownKey={own.key}
                inviteStatus={replies.data?.find((reply) => reply.colleagueId === colleague.id)?.status}
                onCompare={() => setOpenWindow({ kind: "compare", colleague })}
                onRemove={() => setOpenWindow({ kind: "remove", colleague })}
              />
            ))}
          </ul>
        )}
      </div>

      {openWindow?.kind === "invite" && <InviteColleagueDialog own={own} onClose={close} />}
      {openWindow?.kind === "compare" && (
        <CompareCodeDialog
          colleague={openWindow.colleague}
          onClose={close}
          onRemove={() => setOpenWindow({ kind: "remove", colleague: openWindow.colleague })}
        />
      )}
      {openWindow?.kind === "remove" && <RemoveColleagueDialog colleague={openWindow.colleague} onClose={close} />}
    </section>
  );
}
