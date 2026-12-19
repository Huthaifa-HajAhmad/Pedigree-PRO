import { inviteUrl, openInviteOf, useCreateInvite, type Colleague } from "@workspace/api-client-react";
import { Check, Copy, Loader2, Mail, UserPlus } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { buildInviteEmailUrl, openShareExternalUrl, shareAppUrl } from "@/components/share/share-utils";
import { useCopyFeedback } from "@/components/share/use-copy-feedback";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface InviteColleagueDialogProps {
  own: { key: string; name: string };
  onClose: () => void;
}

/** Creates an invite link for one colleague. */
export function InviteColleagueDialog({ own, onClose }: InviteColleagueDialogProps) {
  const createInvite = useCreateInvite();
  const isBusy = createInvite.isPending;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isBusy) onClose();
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" aria-hidden="true" />
            Add a colleague
          </DialogTitle>
          <DialogDescription>
            {createInvite.data
              ? `Send this link to ${createInvite.data.display_name}. It works once, for 7 days.`
              : "Connect once. After that you can send pedigrees that only they can open."}
          </DialogDescription>
        </DialogHeader>
        {createInvite.data ? (
          <InviteReady colleague={createInvite.data} senderName={own.name} onClose={onClose} />
        ) : (
          <NameForm
            isBusy={isBusy}
            error={createInvite.error?.message}
            onSubmit={(colleagueName) => createInvite.mutate({ own, colleagueName })}
            onCancel={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface NameFormProps {
  isBusy: boolean;
  error: string | undefined;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}

function NameForm({ isBusy, error, onSubmit, onCancel }: NameFormProps) {
  const id = useId();
  const [name, setName] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(name.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-name`}>Colleague&rsquo;s name</Label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          autoComplete="off"
          aria-describedby={`${id}-hint`}
        />
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          For your own list. It is not part of the invite.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          No invite was created. {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name.trim() || isBusy}>
          {isBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Create invite
        </Button>
      </div>
    </form>
  );
}

interface InviteReadyProps {
  colleague: Colleague;
  senderName: string;
  onClose: () => void;
}

function InviteReady({ colleague, senderName, onClose }: InviteReadyProps) {
  const { copied, copy } = useCopyFeedback();
  const invite = openInviteOf(colleague);
  if (!invite) return null;
  const url = inviteUrl(shareAppUrl(), invite);

  return (
    <div className="min-w-0 space-y-4">
      <p
        data-testid="invite-url"
        title={url}
        className="truncate rounded-lg border border-border bg-muted/40 px-3 py-2.5 font-mono text-xs text-muted-foreground"
      >
        {url}
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        When {colleague.display_name} accepts, your list shows them as connected. Then compare the check code by phone.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Done
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void openShareExternalUrl(buildInviteEmailUrl(senderName, url), "location")}
        >
          <Mail aria-hidden="true" />
          Email
        </Button>
        <Button type="button" onClick={() => void copy(url)}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
