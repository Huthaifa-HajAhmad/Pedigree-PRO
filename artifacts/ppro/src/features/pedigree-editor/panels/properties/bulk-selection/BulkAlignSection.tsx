import { LayoutGrid } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";

/** Align the selected nodes into one row or column, or spread three or more of them evenly. */
export function BulkAlignSection({
  selectedIds,
  onAlignSelected,
  onDistributeSelected,
}: {
  selectedIds: Set<string>;
  onAlignSelected: (axis: "x" | "y") => void;
  onDistributeSelected: (axis: "x" | "y") => void;
}) {
  return (
    <PanelSection title="Align & Distribute" icon={<LayoutGrid className="w-3.5 h-3.5" />}>
      <div className="space-y-3">
        <div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Align</span>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={() => onAlignSelected("y")} title="Align selected elements horizontally (same row)"
              className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">Horizontal</button>
            <button type="button" onClick={() => onAlignSelected("x")} title="Align selected elements vertically (same column)"
              className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">Vertical</button>
          </div>
        </div>
        <div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider block mb-1">Distribute (3+ nodes)</span>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={() => onDistributeSelected("x")} disabled={selectedIds.size < 3} title="Distribute selected elements horizontally"
              className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed">Horizontal</button>
            <button type="button" onClick={() => onDistributeSelected("y")} disabled={selectedIds.size < 3} title="Distribute selected elements vertically"
              className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-40 disabled:cursor-not-allowed">Vertical</button>
          </div>
        </div>
      </div>
    </PanelSection>
  );
}
