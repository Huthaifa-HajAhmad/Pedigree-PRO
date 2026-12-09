import { restoreDatabase } from "@workspace/api-client-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface DesktopRestorePanelProps {
  id: string;
  /** Runs once the backup is restored. The caller reloads the app. */
  onRestored: () => void;
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Picks a backup file on this computer and restores it. Desktop backups open with this device's key, so no passphrase is asked for. */
export function DesktopRestorePanel({ id, onRestored }: DesktopRestorePanelProps) {
  const [path, setPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = () => {
    setError(null);
    import("@tauri-apps/plugin-dialog")
      .then(({ open }) =>
        open({ filters: [{ name: "Database Backup", extensions: ["db", "sqlite", "sqlite3"] }], multiple: false }),
      )
      .then((selected) => {
        if (typeof selected === "string") setPath(selected);
      })
      .catch((err: unknown) => setError(messageOf(err)));
  };

  const restore = () => {
    if (!path) return;
    setBusy(true);
    setError(null);
    restoreDatabase(path).then(onRestored, (err: unknown) => {
      setError(messageOf(err));
      setBusy(false);
    });
  };

  return (
    <div id={id} className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
      <div className="space-y-1.5">
        <Button variant="outline" size="sm" onClick={choose} disabled={busy}>
          Choose backup file
        </Button>
        {path && <p className="text-xs text-muted-foreground break-all">{path}</p>}
      </div>
      <Button size="sm" onClick={restore} disabled={!path || busy}>
        Restore this backup
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
