import { Lock, Check, Loader2, KeyRound, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OnboardingCreateStatusProps {
  isPending: boolean;
  isSuccess: boolean;
  publicKey: string | null;
  onRetry: () => void;
}

/** Step 3: shows progress while the profile is made, then the sharing key or a retry prompt. */
export function OnboardingCreateStatus({ isPending, isSuccess, publicKey, onRetry }: OnboardingCreateStatusProps) {
  return (
    <div className="w-full flex-1 flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-300">
      {isPending ? <PendingStatus /> : isSuccess ? <SuccessStatus publicKey={publicKey} /> : <FailedStatus onRetry={onRetry} />}
    </div>
  );
}

function PendingStatus() {
  return (
    <>
      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-8 relative">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <KeyRound className="w-4 h-4 text-primary absolute" />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        Securing Your Workspace...
      </h2>
      <p className="text-muted-foreground text-xs mt-3 max-w-xs leading-normal">
        Creating your secure profile and setting up your local database. This happens completely on your device.
      </p>
    </>
  );
}

function SuccessStatus({ publicKey }: { publicKey: string | null }) {
  return (
    <>
      <div className="w-16 h-16 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-6">
        <Check className="w-8 h-8 text-green-500" />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-foreground">
        Profile Successfully Created!
      </h2>
      <p className="text-muted-foreground text-xs mt-1.5 max-w-xs">
        Your secure profile is now active. Your sharing key is listed below:
      </p>

      <div className="w-full max-w-md my-6 p-3 bg-muted rounded-lg border border-border flex flex-col items-start gap-1">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Your Public Sharing Key
        </span>
        <code className="text-[11px] font-mono text-muted-foreground text-left break-all select-all">
          {publicKey ?? "Generating..."}
        </code>
      </div>

      <div className="bg-warning/10 border border-warning/20 rounded-lg p-3 text-[10px] text-left leading-relaxed text-warning max-w-md mb-8">
        <Lock className="w-3.5 h-3.5 text-warning inline mr-1.5 shrink-0" />
        All keys and records are stored directly on this device. Do not clear browser site data or cookies without saving pedigree exports, as your data is kept locally.
      </div>

      <Button
        onClick={() => {
          // Triggers the state update by reloading,
          // which causes the router to recheck and enter the app.
          window.location.reload();
        }}
        className="w-full max-w-md gap-2"
        size="lg"
      >
        Enter Pedigree PRO
        <Sparkles className="w-4 h-4" />
      </Button>
    </>
  );
}

function FailedStatus({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-6">
        <Lock className="w-8 h-8 text-destructive" />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-destructive">
        Generation Failed
      </h2>
      <p className="text-muted-foreground text-sm mt-2">
        There was an error creating your profile. Please try again.
      </p>
      <Button onClick={onRetry} className="mt-6">
        Retry
      </Button>
    </>
  );
}
