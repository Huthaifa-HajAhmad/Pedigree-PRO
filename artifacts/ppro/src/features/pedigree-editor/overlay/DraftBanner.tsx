import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DraftBanner({
  onRestore, onDismiss,
}: {
  onRestore: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-2 border-b border-warning/30 flex-shrink-0 bg-warning/10">
      <div className="flex items-center gap-2">
        <Clock className="w-3.5 h-3.5 text-warning flex-shrink-0" />
        <span className="text-xs text-warning">
          You have unsaved work from a previous session for this pedigree.
        </span>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0 ml-4">
        <Button size="sm" variant="outline" onClick={onRestore} className="border-warning/60 text-warning hover:bg-warning/20">Restore</Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>Dismiss</Button>
      </div>
    </div>
  );
}