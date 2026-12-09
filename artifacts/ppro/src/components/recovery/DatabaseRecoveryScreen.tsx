import type { StartupError } from "@workspace/browser-backend";
import { AlertTriangle, RotateCw, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState, type ElementType, type Ref } from "react";
import { DesktopRestorePanel } from "@/components/recovery/DesktopRestorePanel";
import { RestoreBackupPanel } from "@/components/recovery/RestoreBackupPanel";
import { EraseAllDataDialog } from "@/components/shared/EraseAllDataDialog";
import { Button } from "@/components/ui/button";
import { retryDatabaseOpen, startOverDatabase } from "@/lib/database-recovery";

interface DatabaseRecoveryScreenProps {
  /** Reloads the app. Defaults to a page reload. */
  onReload?: () => void;
  /** Set on desktop when the database could not be opened at startup. Changes the wording and the actions. */
  startupError?: StartupError;
}

function reloadPage() {
  window.location.reload();
}

/** Plain-English account of a desktop startup failure. Nothing is deleted in either case. */
function describeDesktopFailure(error: StartupError): string {
  if (error.kind === "quarantined" && error.quarantine_dir) {
    return `Your data was moved to a safe folder: ${error.quarantine_dir}. Nothing has been deleted.`;
  }
  return `Pedigree PRO could not open its database: ${error.message} Nothing has been deleted.`;
}

/** The title and the explanation at the top of the screen. */
function RecoveryHeader({ startupError }: { startupError?: StartupError }) {
  return (
    <header className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center flex-shrink-0">
        <AlertTriangle className="w-5 h-5 text-warning" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 id="recovery-title" className="text-base font-semibold text-foreground">
          {startupError ? "Database could not be opened" : "Encryption key unavailable"}
        </h1>
        {startupError ? (
          <p className="text-sm text-muted-foreground">{describeDesktopFailure(startupError)}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              This device&apos;s encryption key can&apos;t be read, so your saved data can&apos;t be opened.
            </p>
            <p className="text-sm text-muted-foreground">Nothing has been deleted.</p>
          </>
        )}
      </div>
    </header>
  );
}

/** The browser actions. Focus starts on "Try again". Erasing everything asks for confirmation first. */
function BrowserRecoveryActions({ onReload }: { onReload: () => void }) {
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [eraseOpen, setEraseOpen] = useState(false);
  const tryAgainRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    tryAgainRef.current?.focus();
  }, []);

  return (
    <>
      <div className="space-y-4">
        <RecoveryAction
          id="recovery-try-again"
          label="Try again"
          help="Reload Pedigree PRO and check the key again."
          icon={RotateCw}
          buttonRef={tryAgainRef}
          onClick={onReload}
        />
        <RecoveryAction
          id="recovery-restore"
          label="Restore from a backup"
          help="Use a backup file and its passphrase. The backup replaces the data this device cannot open."
          icon={Upload}
          expanded={restoreOpen}
          controls="recovery-restore-panel"
          onClick={() => setRestoreOpen((open) => !open)}
        />
        {restoreOpen && <RestoreBackupPanel id="recovery-restore-panel" onRestored={onReload} />}
        <RecoveryAction
          id="recovery-start-over"
          label="Start over"
          help="Erase everything on this device and begin with an empty app. Without a backup, the encrypted data cannot be recovered."
          icon={Trash2}
          variant="destructive"
          onClick={() => setEraseOpen(true)}
        />
      </div>
      <EraseAllDataDialog open={eraseOpen} onOpenChange={setEraseOpen} onErased={onReload} />
    </>
  );
}

/**
 * Shown when the database cannot be opened. In the browser, this is a key that cannot be read.
 * On the desktop, it is a database file that failed to open. Either way, the actions are:
 * try again, restore a backup, or start over. Nothing is deleted unless the person chooses it.
 */
export function DatabaseRecoveryScreen({ onReload = reloadPage, startupError }: DatabaseRecoveryScreenProps) {
  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <section
        aria-labelledby="recovery-title"
        className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-sm space-y-5"
      >
        <RecoveryHeader startupError={startupError} />
        {startupError ? (
          <DesktopRecoveryActions onReload={onReload} />
        ) : (
          <BrowserRecoveryActions onReload={onReload} />
        )}
      </section>
    </main>
  );
}

/** The desktop actions. Each one reports a failure in place and stays on the screen. */
function DesktopRecoveryActions({ onReload }: { onReload: () => void }) {
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const run = (action: () => Promise<void>) => {
    setBusy(true);
    setFailure(null);
    action().then(onReload, (err: unknown) => {
      setFailure(err instanceof Error ? err.message : String(err));
      setBusy(false);
    });
  };

  return (
    <div className="space-y-4">
      <RecoveryAction
        id="recovery-try-again"
        label="Try again"
        help="Check the database file again. Nothing is changed."
        icon={RotateCw}
        disabled={busy}
        onClick={() => run(retryDatabaseOpen)}
      />
      <RecoveryAction
        id="recovery-restore"
        label="Restore from a backup"
        help="Choose a backup file saved on this computer. The backup replaces the database that could not be opened."
        icon={Upload}
        expanded={restoreOpen}
        controls="recovery-restore-panel"
        onClick={() => setRestoreOpen((open) => !open)}
      />
      {restoreOpen && <DesktopRestorePanel id="recovery-restore-panel" onRestored={onReload} />}
      <RecoveryAction
        id="recovery-start-over"
        label="Start over"
        help="Start with an empty database. The old database file is moved to a safe folder, not deleted."
        icon={Trash2}
        disabled={busy}
        onClick={() => run(startOverDatabase)}
      />
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </div>
  );
}

interface RecoveryActionProps {
  id: string;
  label: string;
  help: string;
  icon: ElementType;
  onClick: () => void;
  variant?: "outline" | "destructive";
  disabled?: boolean;
  expanded?: boolean;
  controls?: string;
  buttonRef?: Ref<HTMLButtonElement>;
}

/** One of the three actions: a button with a plain-English line under it that explains it. */
function RecoveryAction({
  id,
  label,
  help,
  icon: Icon,
  onClick,
  variant = "outline",
  disabled,
  expanded,
  controls,
  buttonRef,
}: RecoveryActionProps) {
  return (
    <div className="space-y-1.5">
      <Button
        ref={buttonRef}
        variant={variant}
        className="w-full justify-start"
        onClick={onClick}
        disabled={disabled}
        aria-describedby={`${id}-help`}
        aria-expanded={expanded}
        aria-controls={controls}
      >
        <Icon aria-hidden="true" />
        {label}
      </Button>
      <p id={`${id}-help`} className="text-xs text-muted-foreground px-1">
        {help}
      </p>
    </div>
  );
}
