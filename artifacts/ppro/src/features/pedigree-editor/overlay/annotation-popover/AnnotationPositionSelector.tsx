import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { ANNOTATION_POSITIONS, type PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";
import type { UpdateAnnotation } from "./types";

const POSITION_ICONS: Record<string, React.ReactNode> = {
  above: <ArrowUp className="w-3.5 h-3.5" />,
  below: <ArrowDown className="w-3.5 h-3.5" />,
  left: <ArrowLeft className="w-3.5 h-3.5" />,
  right: <ArrowRight className="w-3.5 h-3.5" />,
};

/** Four-way choice of where the note sits relative to its node. Only shown for node notes. */
export function AnnotationPositionSelector({ annotation, onUpdateAnnotation }: { annotation: PedigreeAnnotation; onUpdateAnnotation: UpdateAnnotation }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-semibold text-foreground/80 block">Position Relative to Node</label>
      <div className="grid grid-cols-4 gap-1 bg-muted/20 p-1 rounded-lg border border-border/40">
        {ANNOTATION_POSITIONS.map((p) => {
          const isActive = annotation.position === p;
          return (
            <button
              type="button"
              key={p}
              onClick={() => onUpdateAnnotation({ position: p })}
              className={`py-1 rounded-md text-[10px] transition-all flex items-center justify-center gap-1 capitalize ${
                isActive
                  ? "bg-background text-foreground shadow-xs border border-border/30 font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/40"
              }`}
            >
              {POSITION_ICONS[p]}
              <span>{p}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
