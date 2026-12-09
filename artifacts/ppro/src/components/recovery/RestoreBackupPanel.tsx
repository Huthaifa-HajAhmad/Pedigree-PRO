import { AlertTriangle } from "lucide-react";
import { useId, useState, type ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { restoreFromBackupWithNewKey } from "@/lib/database-recovery";

interface RestoreBackupPanelProps {
  id: string;
  /** Runs once the backup is stored under a new key. The caller reloads the app. */
  onRestored: () => void;
}

/** Reads a chosen backup file and its passphrase, then restores the backup under a new key. */
export function RestoreBackupPanel({ id, onRestored }: RestoreBackupPanelProps) {
  const fileId = useId();
  const passphraseId = useId();
  const [backup, setBackup] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBackup(null);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setBackup(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => setError("The backup file could not be read.");
    reader.readAsText(file);
  };

  const restore = () => {
    if (!backup) return;
    setBusy(true);
    setError(null);
    restoreFromBackupWithNewKey(backup, passphrase).then(onRestored, (err: unknown) => {
      setError(err instanceof Error ? err.message : "The backup could not be restored.");
      setBusy(false);
    });
  };

  return (
    <div id={id} className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor={fileId}>Backup file</Label>
        <Input
          id={fileId}
          type="file"
          accept=".json,.db,.sqlite,.sqlite3,application/json"
          onChange={readFile}
          disabled={busy}
          className="text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={passphraseId}>Backup passphrase</Label>
        <Input
          id={passphraseId}
          type="password"
          autoComplete="off"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          disabled={busy}
          className="text-xs"
        />
      </div>

      <p className="text-xs text-warning flex items-start gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-px" aria-hidden="true" />
        Restoring replaces the data this device cannot open with the data in the backup.
      </p>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <Button className="w-full" onClick={restore} disabled={busy || !backup || !passphrase}>
        {busy ? "Restoring…" : "Restore backup"}
      </Button>
    </div>
  );
}
