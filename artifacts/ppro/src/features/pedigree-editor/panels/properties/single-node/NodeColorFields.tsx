import { NODE_COLOR_PRESETS } from "./node-colors";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type UpdateNode = (updates: Partial<PedigreeNode>) => void;

const CUSTOM_PICKER_BACKGROUND = "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)";

/** Fill colour of the node: preset swatches, a custom colour picker and a Reset link. */
export function NodeColorField({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs text-muted-foreground uppercase tracking-wider">Node Color</label>
        {node.color && (
          <button
            type="button"
            onClick={() => onUpdateSelectedNode({ color: undefined })}
            className="text-[10px] text-muted-foreground hover:text-foreground hover:underline transition-colors font-medium animate-in fade-in duration-200"
          >
            Reset
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 py-1">
        {NODE_COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onUpdateSelectedNode({ color: c })}
            className="w-5.5 h-5.5 rounded-full border border-border/50 transition-transform hover:scale-110 flex-shrink-0"
            style={{ background: c, outline: node.color === c ? "2px solid hsl(var(--primary))" : "none", outlineOffset: 1 }}
            title={c}
          />
        ))}

        <label
          className="relative w-5.5 h-5.5 rounded-full overflow-hidden flex-shrink-0 transition-transform hover:scale-110 cursor-pointer"
          style={{
            boxShadow: "0 0 0 1px hsl(var(--border)/0.3)",
            background: CUSTOM_PICKER_BACKGROUND,
            outline: (node.color && !NODE_COLOR_PRESETS.includes(node.color)) ? "2px solid hsl(var(--primary))" : "none",
            outlineOffset: 1,
          }}
          title="Custom color"
        >
          <input
            type="color"
            value={node.color || "#000000"}
            onChange={(e) => onUpdateSelectedNode({ color: e.target.value })}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Custom color"
          />
        </label>
      </div>
    </div>
  );
}

/** Second colour for half-shaded and dual-phenotype nodes. A × swatch clears it. */
export function SecondaryColorField({ node, onUpdateSelectedNode }: { node: PedigreeNode; onUpdateSelectedNode: UpdateNode }) {
  return (
    <div className="animate-in fade-in slide-in-from-top-1 duration-200">
      <label className="text-xs text-muted-foreground uppercase tracking-wider block mb-1.5">
        Secondary Color (Dual Phenotype)
      </label>
      <div className="flex gap-1.5 flex-wrap items-center">
        <button
          type="button"
          onClick={() => onUpdateSelectedNode({ color2: undefined })}
          className="w-5.5 h-5.5 rounded-full border border-border/50 transition-transform hover:scale-110 flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-muted bg-background"
          style={{ outline: !node.color2 ? "2px solid hsl(var(--primary))" : "none", outlineOffset: 1 }}
          title="Clear secondary color (default background)"
        >
          ×
        </button>
        {NODE_COLOR_PRESETS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onUpdateSelectedNode({ color2: c })}
            className="w-5.5 h-5.5 rounded-full border border-border/50 transition-transform hover:scale-110 flex-shrink-0"
            style={{ background: c, outline: node.color2 === c ? "2px solid hsl(var(--primary))" : "none", outlineOffset: 1 }}
            title={c}
          />
        ))}

        <label
          className="relative w-5.5 h-5.5 rounded-full overflow-hidden flex-shrink-0 transition-transform hover:scale-110 cursor-pointer"
          style={{
            boxShadow: "0 0 0 1px hsl(var(--border)/0.3)",
            background: CUSTOM_PICKER_BACKGROUND,
            outline: (node.color2 && !NODE_COLOR_PRESETS.includes(node.color2)) ? "2px solid hsl(var(--primary))" : "none",
            outlineOffset: 1,
          }}
          title="Custom secondary color"
        >
          <input
            type="color"
            value={node.color2 || "#000000"}
            onChange={(e) => onUpdateSelectedNode({ color2: e.target.value })}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            aria-label="Custom secondary color"
          />
        </label>
      </div>
    </div>
  );
}
