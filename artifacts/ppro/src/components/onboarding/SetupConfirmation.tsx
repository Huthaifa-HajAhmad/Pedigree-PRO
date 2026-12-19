import { ArrowRight, Check, Copy, HardDrive, Lock } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatKeyFingerprint } from "@/lib/dashboard-utils";
import type { AppRuntime } from "@/lib/runtime";

interface SetupConfirmationProps {
  name: string;
  publicKey: string | null;
  runtime: AppRuntime;
  continueLabel?: string;
  onComplete: () => void;
}

type CopyState = "idle" | "copied" | "failed";

/**
 * Shown after the profile exists. Focus moves to the heading so screen readers
 * announce the result; the sharing key can be copied or revealed in full.
 */
export function SetupConfirmation({
  name,
  publicKey,
  runtime,
  continueLabel = "Open workspace",
  onComplete,
}: SetupConfirmationProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [showFullKey, setShowFullKey] = useState(false);

  useEffect(() => {
    headingRef.current?.focus();
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const copyKey = async () => {
    if (!publicKey) return;
    if (resetTimer.current) clearTimeout(resetTimer.current);
    try {
      await navigator.clipboard.writeText(publicKey);
      setCopyState("copied");
      resetTimer.current = setTimeout(() => setCopyState("idle"), 1800);
    } catch {
      setCopyState("failed");
      setShowFullKey(true);
    }
  };

  return (
    <div>
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
        <Check className="h-5 w-5" aria-hidden="true" />
      </div>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-5 text-balance text-[1.75rem] font-semibold leading-tight tracking-tight text-foreground outline-none"
      >
        You&rsquo;re set up, {name}
      </h1>
      <p className="mt-2 text-base leading-relaxed text-muted-foreground">
        Your profile and signing key were created on this device.
      </p>

      <div className="mt-8 rounded-lg border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-medium text-foreground">Sharing key</div>
            <div data-testid="key-fingerprint" className="mt-0.5 font-mono text-sm text-muted-foreground">
              {formatKeyFingerprint(publicKey)}
            </div>
          </div>
          <Button type="button" variant="outline" onClick={copyKey} disabled={!publicKey} className="h-11 gap-1.5">
            {copyState === "copied" ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copyState === "copied" ? "Copied" : "Copy"}
          </Button>
        </div>

        {copyState === "failed" && (
          <p role="status" className="mt-3 text-sm text-foreground">
            Couldn&rsquo;t copy automatically. Select the key below and copy it.
          </p>
        )}
        {showFullKey && publicKey && (
          <code
            data-testid="full-public-key"
            className="mt-3 block select-all break-all rounded-md bg-muted px-3 py-2 font-mono text-xs leading-relaxed text-foreground"
          >
            {publicKey}
          </code>
        )}

        <div className="mt-3 flex items-start justify-between gap-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Colleagues use it to send you encrypted pedigrees. It&rsquo;s always in your profile menu.
          </p>
          {publicKey && (
            <button
              type="button"
              onClick={() => setShowFullKey((v) => !v)}
              aria-expanded={showFullKey}
              className="min-h-[44px] shrink-0 rounded px-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showFullKey ? "Hide full key" : "Show full key"}
            </button>
          )}
        </div>
      </div>

      {runtime === "browser" ? (
        <div
          role="note"
          className="mt-4 flex gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-relaxed text-amber-900 dark:text-amber-200"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-medium">Stored in this browser only</div>
            Clearing this site&rsquo;s data erases it. Export .ppro backups from the editor regularly.
          </div>
        </div>
      ) : (
        <div role="note" className="mt-4 flex gap-3 rounded-lg border border-border p-4 text-sm text-muted-foreground">
          <HardDrive className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Stored in an encrypted database on this computer.
        </div>
      )}

      <Button type="button" size="lg" className="mt-8 h-11 w-full gap-2" onClick={onComplete}>
        {continueLabel}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
