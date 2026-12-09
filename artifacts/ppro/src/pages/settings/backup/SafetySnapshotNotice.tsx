// Notice that shows when the pre-restore safety snapshot was kept, with a button to recover it.
import { History, Undo2 } from "lucide-react";
import type { SafetySnapshot } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

interface SafetySnapshotNoticeProps {
  snapshot: SafetySnapshot;
  onRecover: () => void;
}

export function SafetySnapshotNotice({ snapshot, onRecover }: SafetySnapshotNoticeProps) {
  return (
    <div className="p-3.5 rounded-lg border border-primary/20 bg-primary/5 flex items-center justify-between gap-3">
      <div className="space-y-0.5">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-primary" /> Safety Snapshot (Pre-Restore)
        </span>
        <p className="text-[11px] text-muted-foreground">
          Preserved before last restore:{" "}
          <span className="font-medium text-foreground">
            {new Date(snapshot.created_at).toLocaleString()}
          </span>
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRecover}
        className="text-xs flex-shrink-0"
      >
        <Undo2 className="w-3.5 h-3.5 mr-1.5" />
        Recover Snapshot
      </Button>
    </div>
  );
}
