// Confirm dialog for reverting the database to the safety snapshot kept before the last restore.
import { Undo2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { SafetySnapshot } from "@workspace/api-client-react";

interface RecoverSnapshotDialogProps {
  isDesktop: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshot: SafetySnapshot | null;
  isRecovering: boolean;
  onConfirm: () => void;
}

export function RecoverSnapshotDialog({
  isDesktop,
  open,
  onOpenChange,
  snapshot,
  isRecovering,
  onConfirm,
}: RecoverSnapshotDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-primary">
            <Undo2 className="w-4 h-4 text-primary" /> Recover Safety Snapshot
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            Revert your database to the state preserved immediately prior to your previous restore?
          </DialogDescription>
        </DialogHeader>
        {snapshot && (
          <div className="p-3 rounded-lg border border-border bg-card/50 text-[11px] text-muted-foreground space-y-1">
            <span className="font-semibold text-foreground block">Snapshot Details</span>
            <p>
              Recorded: <span className="font-medium text-foreground">{new Date(snapshot.created_at).toLocaleString()}</span>
            </p>
          </div>
        )}
        <div className="p-3 rounded-lg border border-warning/30 bg-warning/5 text-[11px] text-muted-foreground space-y-1">
          <span className="font-semibold text-foreground block">What happens to your current data</span>
          <p>
            {isDesktop
              ? "Your current database is saved as a new safety snapshot first, so you can undo this step by recovering again."
              : "Changes made since that restore will be lost. This app does not keep a copy of them."}
          </p>
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={onConfirm} disabled={isRecovering}>
            {isRecovering ? "Recovering..." : "Revert to Snapshot"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
