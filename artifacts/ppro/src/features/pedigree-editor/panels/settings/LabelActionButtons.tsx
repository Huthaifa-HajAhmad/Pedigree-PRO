import { Hash, Eye } from "lucide-react";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";

/** The three bulk label actions at the bottom of the Labels & Layout section. */
export function LabelActionButtons() {
  const { state, ops } = usePedigreeEditor();
  const noNodes = state.canvas.nodes.length === 0;
  return (
    <div className="pt-2 space-y-2 border-t border-border/40">
      <button
        type="button"
        disabled={noNodes}
        onClick={ops.bakeEmptyLabels}
        className="w-full text-left flex items-center gap-2 p-2 rounded border border-border bg-card hover:bg-accent/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs"
      >
        <Hash className="w-3.5 h-3.5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-foreground">Fill unlabeled nodes</div>
          <div className="text-[10px] text-muted-foreground leading-normal mt-0.5">Write identifiers into nodes without a name</div>
        </div>
      </button>

      <button
        type="button"
        disabled={noNodes}
        onClick={ops.bakeAllLabels}
        className="w-full text-left flex items-center gap-2 p-2 rounded border border-border bg-card hover:bg-accent/40 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-xs"
      >
        <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-foreground">Apply to all nodes</div>
          <div className="text-[10px] text-muted-foreground leading-normal mt-0.5">Overwrite all labels with generation identifiers</div>
        </div>
      </button>

      <button
        type="button"
        onClick={() => {
          ops.updateCanvas((prev) => {
            const anyVisible = prev.annotations.some((a) => !a.hidden);
            return { ...prev, annotations: prev.annotations.map((a) => ({ ...a, hidden: anyVisible })) };
          });
        }}
        className="w-full text-left flex items-center gap-2 p-2 rounded border border-border bg-card hover:bg-accent/40 transition-all text-xs"
      >
        <Eye className="w-3.5 h-3.5 text-primary shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-foreground">Toggle all annotations</div>
          <div className="text-[10px] text-muted-foreground leading-normal mt-0.5">Hide or show manually added text annotations</div>
        </div>
      </button>
    </div>
  );
}
