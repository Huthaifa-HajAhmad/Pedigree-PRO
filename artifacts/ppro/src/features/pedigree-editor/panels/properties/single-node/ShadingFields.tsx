import React from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type UpdateNode = (updates: Partial<PedigreeNode>) => void;

const ACTIVE_CLASS = "bg-card text-primary border-border/75 shadow-xs font-semibold";
const INACTIVE_CLASS = "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/25";

/** Shading style: the first row picks the fill pattern, the second row picks a half or quarter shade. */
export function ShadingFields({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  const currentShading = node.shading || (node.affected ? "solid" : "none");
  return (
    <div>
      <label className="text-xs text-muted-foreground uppercase tracking-wider block mb-1.5">Shading Style</label>
      <div className="space-y-1.5">
        <ShadingTypeRow currentShading={currentShading} onUpdateSelectedNode={onUpdateSelectedNode} />
        <ShadingPartRow currentShading={currentShading} onUpdateSelectedNode={onUpdateSelectedNode} />
      </div>
    </div>
  );
}

function ShadingTypeRow({ currentShading, onUpdateSelectedNode }: { currentShading: string; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
      {([
        { value: "none", label: "None" },
        { value: "solid", label: "Solid" },
        { value: "striped", label: "Striped" },
        { value: "cross-hatched", label: "Crossed" },
        { value: "dots", label: "Dotted" },
      ] as const).map((opt, idx) => {
        const isActive = currentShading === opt.value;
        return (
          <React.Fragment key={opt.value}>
            {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
            <button
              type="button"
              onClick={() => {
                const isNone = opt.value === "none";
                onUpdateSelectedNode({
                  shading: isNone || opt.value === "solid" ? undefined : opt.value,
                  affected: !isNone,
                  color2: undefined,
                });
              }}
              className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-all border text-center ${
                isActive ? ACTIVE_CLASS : INACTIVE_CLASS
              }`}
            >
              {opt.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function ShadingPartRow({ currentShading, onUpdateSelectedNode }: { currentShading: string; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div className="flex bg-muted/60 p-0.5 rounded-lg border border-border/60 items-stretch w-full">
      {([
        { value: "left-half", label: "Left ½" },
        { value: "right-half", label: "Right ½" },
        { value: "top-half", label: "Top ½" },
        { value: "bottom-half", label: "Bottom ½" },
        { value: "quadrant", label: "Quad ¼" },
      ] as const).map((opt, idx) => {
        const isActive = currentShading === opt.value;
        return (
          <React.Fragment key={opt.value}>
            {idx > 0 && <div className="w-[1px] h-3.5 bg-border/50 shrink-0 self-center" />}
            <button
              type="button"
              onClick={() => {
                onUpdateSelectedNode({
                  shading: opt.value,
                  affected: true,
                });
              }}
              className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-all border text-center ${
                isActive ? ACTIVE_CLASS : INACTIVE_CLASS
              }`}
            >
              {opt.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}
