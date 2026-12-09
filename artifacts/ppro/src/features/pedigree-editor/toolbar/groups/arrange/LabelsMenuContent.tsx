import type { Dispatch, SetStateAction } from "react";
import { Eye, Hash } from "lucide-react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { ToggleSwitch } from "./ToggleSwitch";

/** Contents of the "Labels" menu: the generation-label switch, annotation toggle and label fill/apply actions. */
export function LabelsMenuContent({
  showAutoLabels, canvasNodesLength, closeMenu, setShowAutoLabels, updateCanvas, bakeEmptyLabels, bakeAllLabels,
}: {
  showAutoLabels: boolean;
  canvasNodesLength: number;
  closeMenu: () => void;
  setShowAutoLabels: Dispatch<SetStateAction<boolean>>;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  bakeEmptyLabels: () => void;
  bakeAllLabels: () => void;
}) {
  const toggleAutoLabels = () => {
    setShowAutoLabels((v) => !v);
    closeMenu();
  };

  const toggleAllAnnotations = () => {
    updateCanvas((prev) => {
      const anyVisible = prev.annotations.some((a) => !a.hidden);
      return { ...prev, annotations: prev.annotations.map((a) => ({ ...a, hidden: anyVisible })) };
    });
    closeMenu();
  };

  return (
    <>
      <div className="px-3 py-2 border-b border-border text-xs text-muted-foreground uppercase tracking-widest">
        Generation Labels
      </div>
      <button
        type="button"
        onClick={toggleAutoLabels}
        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left"
      >
        <div>
          <div className="text-xs font-medium text-foreground">{showAutoLabels ? "Hide labels" : "Show labels"}</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {showAutoLabels ? "Turn off overlay" : "Show I:1, II:3 … above each node"}
          </div>
        </div>
        <ToggleSwitch on={showAutoLabels} />
      </button>
      <AnnotationsToggleItem onClick={toggleAllAnnotations} />
      <LabelFillItems canvasNodesLength={canvasNodesLength} bakeEmptyLabels={bakeEmptyLabels} bakeAllLabels={bakeAllLabels} />
    </>
  );
}

/** "Toggle all annotations": hides every annotation, or shows them all if all are hidden. */
function AnnotationsToggleItem({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left border-t border-border"
    >
      <Eye className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary" />
      <div>
        <div className="text-xs font-medium text-foreground">Toggle all annotations</div>
        <div className="text-xs text-muted-foreground mt-0.5">Hide or show every annotation</div>
      </div>
    </button>
  );
}

/** The two label-writing actions. Both are unavailable on an empty canvas. */
function LabelFillItems({ canvasNodesLength, bakeEmptyLabels, bakeAllLabels }: {
  canvasNodesLength: number;
  bakeEmptyLabels: () => void;
  bakeAllLabels: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={bakeEmptyLabels}
        disabled={canvasNodesLength === 0}
        className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left border-t border-border disabled:opacity-40"
      >
        <Hash className="w-4 h-4 mt-0.5 flex-shrink-0 text-primary" />
        <div>
          <div className="text-xs font-medium text-foreground">Fill unlabeled nodes</div>
          <div className="text-xs text-muted-foreground mt-0.5">Write I:1, II:3 … into nodes without a name</div>
        </div>
      </button>
      <button
        type="button"
        onClick={bakeAllLabels}
        disabled={canvasNodesLength === 0}
        className="w-full flex items-start gap-3 px-3 py-2.5 hover:bg-accent transition-colors text-left border-t border-border disabled:opacity-40"
      >
        <Hash className="w-4 h-4 mt-0.5 flex-shrink-0 text-muted-foreground" />
        <div>
          <div className="text-xs font-medium text-foreground">Apply to all nodes</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            Overwrite every label with generated identifier
          </div>
        </div>
      </button>
    </>
  );
}
