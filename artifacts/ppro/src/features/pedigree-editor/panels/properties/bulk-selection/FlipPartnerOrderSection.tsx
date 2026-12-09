import { Heart } from "lucide-react";
import { isPartnerEdge } from "./bulk-helpers";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

/** Swaps the left and right partner of a couple when exactly two nodes that are partners are selected. */
export function FlipPartnerOrderSection({
  selectedIds,
  canvasEdges,
  onToggleCoupleInverted,
}: {
  selectedIds: Set<string>;
  canvasEdges: PedigreeEdge[];
  onToggleCoupleInverted?: (edgeId: string) => void;
}) {
  if (selectedIds.size !== 2) return null;
  const ids = Array.from(selectedIds);
  const coupleEdge = canvasEdges.find(
    (e) =>
      isPartnerEdge(e) &&
      ((e.sourceId === ids[0] && e.targetId === ids[1]) || (e.sourceId === ids[1] && e.targetId === ids[0])),
  );
  if (!coupleEdge || !onToggleCoupleInverted) return null;
  return (
    <PanelSection title="Relationship" icon={<Heart className="w-3 h-3 text-rose-500" />}>
      <button
        type="button"
        onClick={() => onToggleCoupleInverted(coupleEdge.id)}
        className="w-full py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        Flip Partner Order
      </button>
    </PanelSection>
  );
}
