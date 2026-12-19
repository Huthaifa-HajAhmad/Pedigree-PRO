import { useAcceptInvite, useInvite, useListProfiles, type ColleagueInvite } from "@workspace/api-client-react";
import { Contact, Loader2 } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { useLocation, useParams } from "wouter";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { detectRuntime } from "@/lib/runtime";

export default function Invite() {
  const { token = "" } = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const { data: invite, error } = useInvite(token);

  // The key is in memory now, so it does not need to stay in the browser history.
  useEffect(() => {
    if (invite && window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, [invite]);

  return (
    <section className="p-6">
      <PageHeader icon={Contact} title="Invite from a colleague" subtitle="Connect once, then share by name" />
      <div className="max-w-lg rounded-2xl border border-border bg-card p-6 surface-raised">
        {error && (
          <div role="alert" className="space-y-4">
            <p className="text-sm text-foreground">{error.message}</p>
            <Button variant="outline" onClick={() => navigate("/colleagues")}>
              Go to Colleagues
            </Button>
          </div>
        )}
        {invite && <AcceptForm key={invite.token} invite={invite} />}
        {!invite && !error && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            Opening the invite…
          </p>
        )}
      </div>
    </section>
  );
}

function AcceptForm({ invite }: { invite: ColleagueInvite }) {
  const id = useId();
  const [, navigate] = useLocation();
  const { data: profiles } = useListProfiles();
  const accept = useAcceptInvite();
  const [name, setName] = useState(invite.from.name);
  const profile = profiles?.[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const own = { key: profile.public_key, name: profile.display_name };
    accept.mutate(
      { invite, own, name: name.trim() },
      {
        onSuccess: (colleague) => {
          toast({
            title: `Connected with ${colleague.display_name}`,
            description: "Compare codes by phone to be sure it is really them.",
          });
          navigate("/colleagues");
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-foreground">{invite.from.name} wants to connect with you</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          After you accept, you can send each other pedigrees that only the receiver can open. They get your name
          {profile && `, ${profile.display_name},`} and your public sharing key. No patient data is sent.
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-name`}>Name in your list</Label>
        <Input
          id={`${id}-name`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          autoComplete="off"
        />
      </div>
      {detectRuntime() !== "desktop" && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
          Do you use the desktop app? Do not accept here, because the app has its own key. Copy the whole link you
          received, then choose &ldquo;Open shared link&rdquo; on the app&rsquo;s dashboard.
        </p>
      )}
      {accept.isError && (
        <p role="alert" className="text-xs text-destructive">
          You are not connected. {accept.error.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => navigate("/")} disabled={accept.isPending}>
          Not now
        </Button>
        <Button type="submit" disabled={!name.trim() || !profile || accept.isPending}>
          {accept.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Accept
        </Button>
      </div>
    </form>
  );
}
