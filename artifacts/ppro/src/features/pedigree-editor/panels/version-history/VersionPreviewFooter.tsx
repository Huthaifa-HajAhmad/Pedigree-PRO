import { Button } from "@/components/ui/button";

/** Shown while a version is previewed: the highlight toggle, then Restore and Exit. */
export function VersionPreviewFooter({ showVisualDiff, onToggleDiff, onRestore, onExit }: {
  showVisualDiff: boolean;
  onToggleDiff: (enabled: boolean) => void;
  onRestore: () => void;
  onExit: () => void;
}) {
  return (
    <div className="bg-background/95 border-t border-border pt-3.5 mt-3 space-y-3 flex-shrink-0">
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={showVisualDiff}
          onChange={(e) => onToggleDiff(e.target.checked)}
          className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-primary/30"
        />
        <span className="text-xs text-muted-foreground font-semibold">Highlight Changes</span>
      </label>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          onClick={onRestore}
          className="flex-1"
        >
          Restore
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onExit}
        >
          Exit
        </Button>
      </div>
    </div>
  );
}
