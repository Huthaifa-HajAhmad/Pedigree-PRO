import { Eye, EyeOff, Trash2 } from "lucide-react";
import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import type { UpdateAnnotation } from "./types";

/** Bottom row: show or hide the note, and remove it. */
export function AnnotationFooterActions({
  annotation, onUpdateAnnotation, onDeleteAnnotation, onClose,
}: {
  annotation: PedigreeAnnotation;
  onUpdateAnnotation: UpdateAnnotation;
  onDeleteAnnotation: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center justify-between border-t border-border/40 pt-3 mt-1">
      <button
        type="button"
        onClick={() => onUpdateAnnotation({ hidden: !annotation.hidden })}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground py-1 px-2.5 rounded-lg hover:bg-accent/40 transition-all"
      >
        {annotation.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        <span>{annotation.hidden ? "Hidden" : "Visible"}</span>
      </button>

      <button
        type="button"
        onClick={() => { onDeleteAnnotation(); onClose(); }}
        className="flex items-center gap-1.5 text-xs text-destructive hover:bg-destructive/10 py-1 px-2.5 rounded-lg transition-all"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Remove Note</span>
      </button>
    </div>
  );
}
