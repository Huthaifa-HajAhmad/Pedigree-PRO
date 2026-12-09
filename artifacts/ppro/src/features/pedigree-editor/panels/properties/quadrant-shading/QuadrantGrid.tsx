import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { QUADRANTS, type QuadrantId } from "@/features/pedigree-editor/panels/properties/quadrant-shading/quadrant-shading";

/** Grid order, top row first, with the corner rounding that matches each cell's place in the 2x2 square. */
const GRID_CELLS: { id: QuadrantId; corner: string }[] = [
  { id: "q2", corner: "rounded-tl-sm" },
  { id: "q1", corner: "rounded-tr-sm" },
  { id: "q3", corner: "rounded-bl-sm" },
  { id: "q4", corner: "rounded-br-sm" },
];

/** A small 2x2 picture of the node. Each cell fills with its quadrant colour, and clicking one selects it for editing. */
export function QuadrantGrid({
  selected, onSelect, filled, node,
}: {
  selected: QuadrantId;
  onSelect: (quad: QuadrantId) => void;
  filled: Record<QuadrantId, boolean>;
  node: PedigreeNode;
}) {
  return (
    <div className="flex-shrink-0 grid grid-cols-2 gap-1 w-14 h-14 bg-card p-1 rounded-md border border-border/80 relative">
      {GRID_CELLS.map(({ id, corner }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          className={`w-5 h-5 ${corner} border transition-all ${
            selected === id ? "ring-2 ring-primary ring-offset-1 z-10 scale-105" : "border-border/45"
          }`}
          style={{
            backgroundColor: filled[id] ? (node[QUADRANTS[id].colorField] || node.color || "hsl(var(--primary))") : "transparent",
          }}
          title={`${QUADRANTS[id].label} — Click to select`}
        />
      ))}
    </div>
  );
}
