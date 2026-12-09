import { Heart, Plus, Trash2 } from "lucide-react";
import { resolveCouplePair } from "../couple-pair";
import { COUPLE_LABELS } from "../types";
import { isPartnerEdge } from "./bulk-helpers";
import { haveChildTogether } from "./relationship-analysis";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** The four relationship types for one partner link. The current type is highlighted. */
function RelationshipTypeButtons({
  edge,
  onUpdateEdgeType,
}: {
  edge: PedigreeEdge;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1">
      {(["couple", "consanguinity", "divorced", "separated"] as const).map((t) => (
        <button key={t} type="button"
          aria-label={`Set relationship to ${COUPLE_LABELS[t]}`}
          aria-pressed={edge.type === t}
          onClick={() => onUpdateEdgeType?.(edge.id, t)}
          className={`py-1.5 text-xs rounded-lg border transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
            edge.type === t
              ? "border-primary/60 text-primary bg-primary/5 hover:bg-primary/10 font-medium"
              : "border-border/80 text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground"
          }`}>
          {COUPLE_LABELS[t]}
        </button>
      ))}
    </div>
  );
}

/** One existing partner link: its label, remove button, type choices and an optional "Add Child" button. */
function CoupleEdgeRow({
  edge,
  srcNode,
  tgtNode,
  noChildren,
  onRemoveEdges,
  onUpdateEdgeType,
  onCreateCoupleAndChild,
}: {
  edge: PedigreeEdge;
  srcNode: PedigreeNode | undefined;
  tgtNode: PedigreeNode | undefined;
  noChildren: boolean;
  onRemoveEdges: (edgeIds: string[]) => void;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
}) {
  const srcLabel = srcNode ? srcNode.label || srcNode.id : undefined;
  const tgtLabel = tgtNode ? tgtNode.label || tgtNode.id : undefined;
  return (
    <div className="flex flex-col gap-1.5 py-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground truncate">
          {srcLabel} — {tgtLabel}
        </span>
        <button type="button" onClick={() => onRemoveEdges([edge.id])}
          aria-label={`Remove relationship between ${srcLabel} and ${tgtLabel}`}
          className="text-xs text-destructive/70 hover:text-destructive transition-colors">
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      <RelationshipTypeButtons edge={edge} onUpdateEdgeType={onUpdateEdgeType} />
      {noChildren && onCreateCoupleAndChild && (
        <button type="button"
          onClick={() => {
            const { maleId, femaleId } = resolveCouplePair(
              { id: edge.sourceId, type: srcNode?.type ?? "unknown" },
              { id: edge.targetId, type: tgtNode?.type ?? "unknown" },
            );
            onCreateCoupleAndChild(maleId, femaleId);
          }}
          className="w-full mt-1 py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <Plus className="w-3 h-3 inline mr-1" />Add Child
        </button>
      )}
    </div>
  );
}

/** Lists the partner links already between the selected nodes, with controls to edit or remove them. */
export function ExistingRelationshipsSection({
  selectedIds,
  canvasNodes,
  canvasEdges,
  onRemoveEdges,
  onUpdateEdgeType,
  onCreateCoupleAndChild,
}: {
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onRemoveEdges?: (edgeIds: string[]) => void;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
}) {
  const coupleEdges = canvasEdges.filter(
    (e) => isPartnerEdge(e) && selectedIds.has(e.sourceId) && selectedIds.has(e.targetId),
  );
  if (coupleEdges.length === 0 || !onRemoveEdges) return null;

  const noChildrenOf = (e: PedigreeEdge) => !haveChildTogether(e.sourceId, e.targetId, canvasNodes, canvasEdges);
  const sectionTitle = coupleEdges.some(noChildrenOf) ? "Parents" : "Relationship";

  return (
    <PanelSection title={sectionTitle} icon={<Heart className="w-3 h-3" />} defaultOpen={true}>
      {coupleEdges.map((e) => (
        <CoupleEdgeRow
          key={e.id}
          edge={e}
          srcNode={canvasNodes.find((n) => n.id === e.sourceId)}
          tgtNode={canvasNodes.find((n) => n.id === e.targetId)}
          noChildren={noChildrenOf(e)}
          onRemoveEdges={onRemoveEdges}
          onUpdateEdgeType={onUpdateEdgeType}
          onCreateCoupleAndChild={onCreateCoupleAndChild}
        />
      ))}
    </PanelSection>
  );
}
