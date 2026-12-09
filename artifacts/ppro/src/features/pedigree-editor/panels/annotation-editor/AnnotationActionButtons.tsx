import { ArrowUp, ArrowDown, Trash2, Eye, EyeOff } from "lucide-react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/** Reorder, visibility and remove buttons at the right end of an annotation row. */
export function AnnotationActionButtons({
  annotation, onUpdate, onDelete, onReorder, isFirst, isLast,
}: {
  annotation: PedigreeAnnotation;
  onUpdate: (u: Partial<PedigreeAnnotation>) => void;
  onDelete: () => void;
  onReorder?: (direction: "up" | "down") => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  return (
    <div className="flex items-center gap-0.5 flex-shrink-0">
      {onReorder && (
        <ReorderButton direction="up" disabled={isFirst} onClick={() => onReorder("up")} />
      )}
      {onReorder && (
        <ReorderButton direction="down" disabled={isLast} onClick={() => onReorder("down")} />
      )}

      {/* Visibility toggle */}
      <button
        type="button"
        onClick={() => onUpdate({ hidden: !annotation.hidden })}
        className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
        title={annotation.hidden ? "Show annotation" : "Hide annotation"}
      >
        {annotation.hidden ? (
          <EyeOff className="w-3.5 h-3.5 text-muted-foreground/50" />
        ) : (
          <Eye className="w-3.5 h-3.5" />
        )}
      </button>

      {/* Remove button */}
      <button
        type="button"
        onClick={onDelete}
        className="p-1 rounded-md text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors"
        title="Remove annotation"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/** Moves a note up or down in its stack. Disabled at the end of the stack. */
function ReorderButton({ direction, disabled, onClick }: { direction: "up" | "down"; disabled: boolean; onClick: () => void }) {
  const isUp = direction === "up";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`p-1 rounded-md transition-colors ${
        disabled
          ? "text-muted-foreground/20 cursor-not-allowed"
          : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
      }`}
      title={isUp ? "Move stack up" : "Move stack down"}
    >
      {isUp ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
    </button>
  );
}
