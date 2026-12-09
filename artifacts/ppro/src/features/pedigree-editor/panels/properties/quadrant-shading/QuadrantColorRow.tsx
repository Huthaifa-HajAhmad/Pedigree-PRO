import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { Quadrant } from "@/features/pedigree-editor/panels/properties/quadrant-shading/quadrant-shading";

const SWATCHES = ["#ffb3b3", "#ffd9b3", "#ffffb3", "#c1f0c1", "#b3d9ff", "#d9b3ff", "#ffb3d9", "#e2e8f0"];

/** Colour controls for the selected quadrant. Shown only while that quadrant is shaded. */
export function QuadrantColorRow({
  quadrant, node, activeColor, onUpdate,
}: {
  quadrant: Quadrant;
  node: PedigreeNode;
  activeColor: string;
  onUpdate: (updates: Partial<PedigreeNode>) => void;
}) {
  return (
    <div className="space-y-1.5 bg-card/10 border border-border/30 p-2 rounded-lg animate-in fade-in duration-200">
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
          Shading Color
        </span>
        {node[quadrant.colorField] && (
          <button
            type="button"
            onClick={() => onUpdate({ [quadrant.colorField]: undefined })}
            className="text-[9px] text-primary hover:text-primary-foreground hover:bg-primary/20 px-1 rounded transition-colors"
            title="Reset to default shading color"
          >
            Reset
          </button>
        )}
      </div>

      <QuadrantSwatches quadrant={quadrant} node={node} activeColor={activeColor} onUpdate={onUpdate} />
    </div>
  );
}

function QuadrantSwatches({
  quadrant, node, activeColor, onUpdate,
}: {
  quadrant: Quadrant;
  node: PedigreeNode;
  activeColor: string;
  onUpdate: (updates: Partial<PedigreeNode>) => void;
}) {
  const current = node[quadrant.colorField] as string | undefined;
  const isCustom = Boolean(current && !SWATCHES.includes(current));

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onUpdate({ [quadrant.colorField]: c })}
          className="w-4 h-4 rounded-full border border-border/30 transition-transform hover:scale-110 flex-shrink-0"
          style={{
            background: c,
            outline: current === c ? "2px solid hsl(var(--primary))" : "none",
            outlineOffset: 1,
          }}
          title={c}
        />
      ))}
      <label
        className="relative w-4 h-4 rounded-full overflow-hidden flex-shrink-0 transition-transform hover:scale-110 cursor-pointer border border-border/30"
        style={{
          background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
          outline: isCustom ? "2px solid hsl(var(--primary))" : "none",
          outlineOffset: 1,
        }}
        title="Custom quadrant color"
      >
        <input
          type="color"
          value={activeColor}
          onChange={(e) => onUpdate({ [quadrant.colorField]: e.target.value })}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          aria-label={`Custom color for ${quadrant.label}`}
        />
      </label>
    </div>
  );
}
