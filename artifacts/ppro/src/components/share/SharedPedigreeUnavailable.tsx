import { KeyRound, Link2Off, RefreshCw, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import { OpenShareLinkDialog } from "./OpenShareLinkDialog";
import { Button } from "@/components/ui/button";
import { detectRuntime } from "@/lib/runtime";

interface SharedPedigreeUnavailableProps {
  message: string;
  /** The pedigree was found, but no key on this device opens it. */
  isLocked: boolean;
  onRetry: () => void;
}

export function SharedPedigreeUnavailable({ message, isLocked, onRetry }: SharedPedigreeUnavailableProps) {
  const Icon = isLocked ? KeyRound : Link2Off;
  const isBrowser = detectRuntime() === "browser";
  return (
    <main className="flex flex-col items-center justify-center min-h-dvh gap-4 bg-background px-6 py-10">
      <Icon className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
      <h1 className="text-lg font-semibold tracking-tight text-foreground text-center">
        This shared pedigree cannot be opened
      </h1>
      <p role="alert" className="text-muted-foreground text-sm text-center max-w-md">
        {message}
      </p>
      {isLocked && isBrowser && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl border border-border bg-muted max-w-md">
          <ShieldAlert className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" aria-hidden="true" />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Was it locked to your desktop app key? Then open it there: copy the link, choose &ldquo;Open shared
            link&rdquo; on the dashboard of the desktop app and paste it.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
        <Button onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          Retry
        </Button>
        <OpenShareLinkDialog>
          <Button variant="outline">Paste another link</Button>
        </OpenShareLinkDialog>
        <Button asChild variant="outline">
          <Link href="/">Back to Pedigree PRO</Link>
        </Button>
      </div>
    </main>
  );
}
