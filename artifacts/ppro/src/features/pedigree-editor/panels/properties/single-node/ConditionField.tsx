import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Phenotype label that is added to the legend. Shown once the node is shaded or affected. */
export function ConditionField({
  node,
  onUpdateSelectedNode,
}: {
  node: PedigreeNode;
  onUpdateSelectedNode: (updates: Partial<PedigreeNode>) => void;
}) {
  return (
    <div className="animate-in fade-in slide-in-from-top-1 duration-200">
      <label htmlFor="prop-node-condition" className="text-xs text-muted-foreground uppercase tracking-wider block mb-1">
        Phenotype (Added to Legend)
      </label>
      <input
        id="prop-node-condition"
        value={node.condition ?? ""}
        onChange={(e) => onUpdateSelectedNode({ condition: e.target.value || undefined })}
        placeholder="e.g. Breast Cancer, Lynch Syndrome"
        className="w-full bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-xs outline-none hover:bg-accent/20 focus:border-muted-foreground/45 focus-visible:ring-0 shadow-none transition-all duration-200"
      />
    </div>
  );
}
