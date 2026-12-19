import { useCreateProfile } from "@workspace/api-client-react";
import { AlertCircle, ArrowRight, Dna, HardDrive, Loader2, PenLine, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { SetupConfirmation } from "@/components/onboarding/SetupConfirmation";
import { SignaturePreview } from "@/components/onboarding/SignaturePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { detectRuntime, type AppRuntime } from "@/lib/runtime";

const ROLES = [
  "Clinical Geneticist",
  "Genetic Counselor",
  "Rare Disease Specialist",
  "Pedigree Analyst",
  "Medical Oncologist",
  "Pediatrician",
  "Research Fellow",
] as const;
const OTHER_ROLE = "Other";

const TRUST_FACTS = [
  {
    icon: HardDrive,
    text: "Patient records stay on this device. No account needed; nothing leaves it unless you share.",
  },
  { icon: PenLine, text: "Saves are signed with a key created for you here." },
  { icon: Send, text: "Shared pedigrees are encrypted on this device before they are sent." },
] as const;

interface OnboardingProps {
  /** Called once the profile exists, so the app keeps setup open for the confirmation. */
  onCreated?: () => void;
  /** Called when the clinician leaves the confirmation and enters the workspace. */
  onComplete: () => void;
  /** Replaces the text under the heading when setup is needed for one task, such as saving a shared pedigree. */
  intro?: string;
  /** Label of the button that calls `onComplete`. */
  continueLabel?: string;
  /** Shows a way back when the clinician can continue without a profile. */
  onCancel?: () => void;
  /** Overrides runtime detection (tests). */
  runtime?: AppRuntime;
}

export default function Onboarding({
  onCreated,
  onComplete,
  intro = "Your name and role appear on every pedigree you save here. You can edit them later in Profiles.",
  continueLabel,
  onCancel,
  runtime = detectRuntime(),
}: OnboardingProps) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<string>(ROLES[0]);
  const [customRole, setCustomRole] = useState("");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const specialtyRef = useRef<HTMLInputElement>(null);
  const choseOtherRef = useRef(false);
  const createProfile = useCreateProfile();

  const roleLabel = role === OTHER_ROLE ? customRole.trim() : role;
  const canSubmit = name.trim().length > 0 && roleLabel.length > 0 && !createProfile.isPending;

  const handleRoleChange = (next: string) => {
    choseOtherRef.current = next === OTHER_ROLE;
    setRole(next);
  };

  // A closing list gives focus back to Role. After choosing "Other", the next thing to fill in
  // is the specialty, so focus goes there instead.
  const handleRoleListClosed = (e: Event) => {
    if (!choseOtherRef.current) return;
    choseOtherRef.current = false;
    e.preventDefault();
    specialtyRef.current?.focus();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setFailed(false);
    createProfile.mutate(
      { display_name: name.trim(), role_label: roleLabel },
      {
        onSuccess: (data) => {
          onCreated?.();
          setPublicKey(data.public_key);
          setDone(true);
        },
        onError: () => setFailed(true),
      },
    );
  };

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section className="flex flex-col px-6 py-8 sm:px-10 lg:px-16">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <Dna className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">Pedigree PRO</span>
        </div>

        <div className="flex flex-1 items-center">
          <div className="mx-auto w-full max-w-[26rem] py-12 lg:mx-0">
            {done ? (
              <SetupConfirmation
                name={name.trim()}
                publicKey={publicKey}
                runtime={runtime}
                continueLabel={continueLabel}
                onComplete={onComplete}
              />
            ) : (
              <>
                <h1 className="text-balance text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground">
                  Set up your clinician profile
                </h1>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">{intro}</p>

                <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
                  <div className="space-y-2">
                    <Label htmlFor="onboarding-name">Your name</Label>
                    <Input
                      id="onboarding-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dr. Sarah Chen"
                      autoComplete="name"
                      autoFocus
                      required
                      disabled={createProfile.isPending}
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="onboarding-role">Role</Label>
                    <Select value={role} onValueChange={handleRoleChange} disabled={createProfile.isPending}>
                      <SelectTrigger id="onboarding-role" className="h-11 text-base md:text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent onCloseAutoFocus={handleRoleListClosed}>
                        {ROLES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                        <SelectItem value={OTHER_ROLE}>Other…</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {role === OTHER_ROLE && (
                    <div className="space-y-2">
                      <Label htmlFor="onboarding-custom-role">Your specialty</Label>
                      <Input
                        id="onboarding-custom-role"
                        ref={specialtyRef}
                        value={customRole}
                        onChange={(e) => setCustomRole(e.target.value)}
                        placeholder="e.g. Cardiologist"
                        required
                        disabled={createProfile.isPending}
                        className="h-11"
                      />
                    </div>
                  )}

                  {failed && (
                    <div
                      role="alert"
                      className="flex gap-2.5 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>We couldn&rsquo;t create your profile. Your details are still here, so try again.</span>
                    </div>
                  )}

                  <Button type="submit" size="lg" className="h-11 w-full gap-2" disabled={!canSubmit}>
                    {createProfile.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Creating your key…
                      </>
                    ) : (
                      <>
                        Create profile
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                  {onCancel && (
                    <Button type="button" variant="ghost" className="w-full" onClick={onCancel}>
                      Back to the shared pedigree
                    </Button>
                  )}
                </form>

                <ul className="mt-10 space-y-3 border-t border-border pt-6">
                  {TRUST_FACTS.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex gap-3 text-sm leading-snug text-muted-foreground">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {text}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </section>

      <aside className="hidden items-center justify-center border-l border-border bg-muted/40 p-12 lg:flex">
        <SignaturePreview name={name} role={roleLabel} publicKey={publicKey} />
      </aside>
    </main>
  );
}
