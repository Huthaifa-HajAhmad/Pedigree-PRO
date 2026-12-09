// Dialog that asks the user to confirm a restore, which replaces the current database.
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { useBackupRestore } from "@/pages/settings/backup/useBackupRestore";

export function RestoreConfirmDialog({ restore }: { restore: ReturnType<typeof useBackupRestore> }) {
  return (
    <Dialog open={restore.confirmModalOpen} onOpenChange={restore.setConfirmModalOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-warning">
            <AlertTriangle className="w-4 h-4 text-warning" /> Confirm Database Restore
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            Are you sure you want to restore the database? This action will overwrite your current patient records, pedigrees, and version history.
          </DialogDescription>
        </DialogHeader>
        <div className="p-3 rounded-lg border border-border bg-card/50 text-[11px] text-muted-foreground space-y-1">
          <span className="font-semibold text-foreground block">Safety Snapshot Protection</span>
          <p>
            A pre-restore backup snapshot will be preserved automatically before any changes are applied.
          </p>
          {restore.pendingDesktopPath && (
            <p className="truncate font-mono text-[10px] text-primary pt-1">
              Source: {restore.pendingDesktopPath}
            </p>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={restore.closeConfirmModal}>
            Cancel
          </Button>
          <Button size="sm" onClick={restore.confirmRestore} disabled={restore.isRestoring}>
            {restore.isRestoring ? "Restoring..." : "Confirm & Restore"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
