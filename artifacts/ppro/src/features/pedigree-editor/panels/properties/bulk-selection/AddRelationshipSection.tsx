import { GitBranch, Heart, Link2, Plus } from "lucide-react";
import { resolveCouplePair } from "../couple-pair";
import { analyzeRelationship } from "./relationship-analysis";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type CreateHandlers = {
  onCreateCoupleEdge: (sourceId: string, targetId: string) => void;
  onCreateConsanguinityEdge: (sourceId: string, targetId: string) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
  onCreateParentsForGroup?: (nodeIds: string[]) => void;
};

/** The "Couple" and "Consang." buttons. "Consang." is highlighted when the pair looks related. */
function PartnerButtons({
  isGeneticRelative,
  onCouple,
  onConsanguinity,
}: {
  isGeneticRelative: boolean;
  onCouple: () => void;
  onConsanguinity: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1">
      <button
        type="button"
        onClick={onCouple}
        className="border-border/80 text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground py-1.5 text-xs border rounded-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      >
        <Heart className="w-3 h-3 inline mr-1" />Couple
      </button>
      <button
        type="button"
        onClick={onConsanguinity}
        className={`py-1.5 text-xs border rounded-lg transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
          isGeneticRelative
            ? "border-amber-500/50 text-amber-600 dark:text-amber-500 bg-amber-500/5 dark:bg-amber-500/10 hover:bg-amber-500/15"
            : "border-border/80 text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground"
        }`}
      >
        <GitBranch className="w-3 h-3 inline mr-1" />Consang.
      </button>
    </div>
  );
}

/** The buttons that create a relationship between the two selected nodes. */
function CreateRelationshipButtons({
  pair,
  maleId,
  femaleId,
  isGeneticRelative,
  hasNoParents,
  handlers,
}: {
  pair: [PedigreeNode, PedigreeNode];
  maleId: string;
  femaleId: string;
  isGeneticRelative: boolean;
  hasNoParents: boolean;
  handlers: CreateHandlers;
}) {
  const { onCreateCoupleEdge, onCreateConsanguinityEdge, onCreateCoupleAndChild, onCreateParentsForGroup } = handlers;
  return (
    <>
      <PartnerButtons
        isGeneticRelative={isGeneticRelative}
        onCouple={() => onCreateCoupleEdge(maleId, femaleId)}
        onConsanguinity={() => onCreateConsanguinityEdge(maleId, femaleId)}
      />

      {onCreateCoupleAndChild && (
        <button
          type="button"
          onClick={() => onCreateCoupleAndChild(maleId, femaleId)}
          className="w-full mt-1 py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <Plus className="w-3 h-3 inline mr-1" />Add Child
        </button>
      )}

      {hasNoParents && onCreateParentsForGroup && (
        <button
          type="button"
          onClick={() => onCreateParentsForGroup(pair.map((n) => n.id))}
          className="w-full mt-1.5 py-1.5 text-xs border border-primary/40 rounded-lg text-primary bg-primary/5 hover:bg-primary/10 transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-medium"
        >
          <Plus className="w-3 h-3 inline mr-1" />Add Shared Parents
        </button>
      )}
    </>
  );
}

/** Offers couple / consanguineous / child / shared-parent actions when exactly two unrelated nodes are selected. */
export function AddRelationshipSection({
  selectedIds,
  canvasNodes,
  canvasEdges,
  onCreateCoupleEdge,
  onCreateConsanguinityEdge,
  onCreateCoupleAndChild,
  onCreateParentsForGroup,
}: {
  selectedIds: Set<string>;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onCreateCoupleEdge?: (sourceId: string, targetId: string) => void;
  onCreateConsanguinityEdge?: (sourceId: string, targetId: string) => void;
  onCreateCoupleAndChild?: (maleId: string, femaleId: string) => void;
  onCreateParentsForGroup?: (nodeIds: string[]) => void;
}) {
  if (selectedIds.size !== 2 || !onCreateCoupleEdge || !onCreateConsanguinityEdge) return null;
  const nodes = canvasNodes.filter((n) => selectedIds.has(n.id));
  if (nodes.length !== 2) return null;
  const a = nodes[0]!;
  const b = nodes[1]!;

  const facts = analyzeRelationship(a, b, canvasEdges);
  if (facts.hasRelEdge || facts.isBlocked) return null;

  const { maleId, femaleId } = resolveCouplePair(a, b);

  return (
    <PanelSection title="Add Relationship" icon={<Link2 className="w-3 h-3" />} defaultOpen={true}>
      {facts.isGeneticRelative ? (
        <div className="p-2.5 rounded-lg border border-warning/20 bg-warning/5 text-warning text-xs leading-relaxed mb-2">
          Genetic relationship detected. Consanguineous link recommended.
        </div>
      ) : null}

      <CreateRelationshipButtons
        pair={[a, b]}
        maleId={maleId}
        femaleId={femaleId}
        isGeneticRelative={facts.isGeneticRelative}
        hasNoParents={facts.hasNoParents}
        handlers={{ onCreateCoupleEdge, onCreateConsanguinityEdge, onCreateCoupleAndChild, onCreateParentsForGroup }}
      />
    </PanelSection>
  );
}
