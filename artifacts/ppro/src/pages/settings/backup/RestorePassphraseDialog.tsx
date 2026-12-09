// Dialog that asks for the passphrase of an encrypted browser backup before restoring it.
import { AlertTriangle, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { useBackupRestore } from "@/pages/settings/backup/useBackupRestore";

export function RestorePassphraseDialog({ restore }: { restore: ReturnType<typeof useBackupRestore> }) {
  return (
    <Dialog open={restore.passphraseModalOpen} onOpenChange={restore.setPassphraseModalOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Upload className="w-4 h-4 text-primary" /> Enter Backup Passphrase
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            This backup envelope is protected with passphrase-derived PBKDF2 encryption. Enter the passphrase used during export.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <label htmlFor="restore-passphrase" className="text-xs font-medium text-foreground">
            Passphrase
          </label>
          <Input
            id="restore-passphrase"
            type="password"
            placeholder="Enter backup passphrase"
            value={restore.passphrase}
            onChange={(e) => restore.setPassphrase(e.target.value)}
            className="text-xs"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && restore.pendingData && restore.passphrase) {
                restore.submitPassphrase();
              }
            }}
          />
          <p className="text-[11px] text-warning flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
            Restoring will replace the active database. A safety snapshot is created automatically.
          </p>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={restore.closePassphraseModal}>
            Cancel
          </Button>
          <Button size="sm" onClick={restore.submitPassphrase} disabled={restore.isRestoring || !restore.passphrase}>
            {restore.isRestoring ? "Restoring..." : "Restore Database"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
