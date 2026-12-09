import { useState } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { getQuadrantsForStyle } from "@/features/pedigree-editor/utils/helpers";
import { QUADRANTS, shadingAfterToggle, type QuadrantId } from "@/features/pedigree-editor/panels/properties/quadrant-shading/quadrant-shading";
import { QuadrantGrid } from "@/features/pedigree-editor/panels/properties/quadrant-shading/QuadrantGrid";
import { QuadrantColorRow } from "@/features/pedigree-editor/panels/properties/quadrant-shading/QuadrantColorRow";

export function NodeQuadrantShadingSection({
  singleSelected,
  onUpdateSelectedNode,
}: {
  singleSelected: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  const [selectedQuad, setSelectedQuad] = useState<QuadrantId>("q1");

  const [q1, q2, q3, q4] = getQuadrantsForStyle(singleSelected.shading || "");
  const filled = { q1, q2, q3, q4 };

  const activeQ = QUADRANTS[selectedQuad];
  const activeFilled = filled[selectedQuad];
  const activeColor = (singleSelected[activeQ.colorField] as string) || singleSelected.color || "#000000";

  return (
    <div className="space-y-3 border-t border-border pt-3 animate-in fade-in slide-in-from-top-1 duration-200">
      <div className="flex items-center gap-3 bg-muted/15 p-2 rounded-lg border border-border/40">
        <QuadrantGrid selected={selectedQuad} onSelect={setSelectedQuad} filled={filled} node={singleSelected} />

        {/* Selected Quadrant Status Info */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          <span className="text-[9px] uppercase tracking-wider font-semibold text-muted-foreground">
            Selected Segment
          </span>
          <span className="text-xs font-bold text-foreground truncate">
            {activeQ.label}
          </span>
          <label className="flex items-center gap-1.5 mt-1 text-[11px] text-muted-foreground select-none cursor-pointer">
            <input
              type="checkbox"
              checked={activeFilled}
              onChange={(e) => onUpdateSelectedNode(shadingAfterToggle(filled, selectedQuad, e.target.checked))}
              className="rounded w-3 h-3 border-border/80 text-primary focus:ring-primary/40 focus:ring-offset-0 focus:ring-1"
            />
            <span>Shade this quadrant</span>
          </label>
        </div>
      </div>

      {activeFilled && (
        <QuadrantColorRow quadrant={activeQ} node={singleSelected} activeColor={activeColor} onUpdate={onUpdateSelectedNode} />
      )}
    </div>
  );
}
