import { AddRelationshipSection } from "./AddRelationshipSection";
import { ExistingRelationshipsSection } from "./ExistingRelationshipsSection";
import { FlipPartnerOrderSection } from "./FlipPartnerOrderSection";
import { TwinsSection } from "./TwinsSection";
import { areSiblingNodes } from "./relationship-analysis";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type RelationshipSectionsProps = {
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onMarkAsTwins?: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins?: (nodeIds: string[]) => void;
  onRemoveEdges?: (edgeIds: string[]) => void;
  onUpdateEdgeType?: (edgeId: string, type: PedigreeEdge["type"]) => void;
  onToggleCoupleInverted?: (edgeId: string) => void;
  onCreateCoupleEdge?: (sourceId: string, targetId: string) => void;
  onCreateConsanguinityEdge?: (sourceId: string, targetId: string) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
  onCreateParentsForGroup?: (nodeIds: string[]) => void;
};

/** Every section about how the selected nodes relate: add, edit, twins and partner order. */
export function RelationshipSections(props: RelationshipSectionsProps) {
  const { selectedIds, canvasNodes, canvasEdges, onMarkAsTwins, onUnmarkTwins } = props;
  const areSiblings = selectedIds.size >= 2 && areSiblingNodes(canvasNodes.filter(n => selectedIds.has(n.id)), canvasEdges);
  const hasExistingTwins = areSiblings && canvasEdges.some(e => e.type === "parent-child" && e.twinGroup && selectedIds.has(e.targetId));

  return (
    <>
      <AddRelationshipSection {...props} />

      <ExistingRelationshipsSection {...props} />

      {areSiblings && onMarkAsTwins && onUnmarkTwins && (
        <TwinsSection
          selectedIds={selectedIds}
          hasExistingTwins={hasExistingTwins}
          onMarkAsTwins={onMarkAsTwins}
          onUnmarkTwins={onUnmarkTwins}
        />
      )}

      <FlipPartnerOrderSection {...props} />
    </>
  );
}
