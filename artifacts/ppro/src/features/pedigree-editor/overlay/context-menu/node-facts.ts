import type { MenuFacts } from "./types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { isPartnerEdge } from "@/features/pedigree-editor/panels/properties/bulk-selection/bulk-helpers";

export type RelationFacts = {
  partnerEdges: PedigreeEdge[];
  hasPartner: boolean;
  hasParents: boolean;
  hasChildren: boolean;
  otherProband: PedigreeNode | undefined;
};

/** How the node is linked to others: partners, parents, children, and another node that is already proband. */
export function nodeRelationFacts(ctxNodeId: string, canvasEdges: PedigreeEdge[], canvasNodes: PedigreeNode[]): RelationFacts {
  const partnerEdges = canvasEdges.filter((e) => isPartnerEdge(e) && (e.sourceId === ctxNodeId || e.targetId === ctxNodeId));
  return {
    partnerEdges,
    hasPartner: partnerEdges.length > 0,
    hasParents: canvasEdges.some((e) => e.type === "parent-child" && e.targetId === ctxNodeId),
    hasChildren: canvasEdges.some((e) => e.type === "parent-child" && e.sourceId === ctxNodeId),
    otherProband: canvasNodes.find((n) => n.proband && n.id !== ctxNodeId),
  };
}

/** Builds the values the menu reads, including the short summary under the node name. */
export function buildMenuFacts(ctxNode: PedigreeNode, selectedIds: Set<string> | undefined, relation: RelationFacts): MenuFacts {
  const isPregnancy = ctxNode.type === "pregnancy";
  const isSab = ctxNode.type === "sab";
  const partnerCount = relation.partnerEdges.length;
  const contextSummary = [
    relation.hasPartner && `${partnerCount} partner${partnerCount > 1 ? "s" : ""}`,
    relation.hasParents && "has parents",
    relation.hasChildren && "has children",
  ].filter(Boolean).join(" · ");
  return {
    isMultiSelect: !!(selectedIds && selectedIds.size > 1 && selectedIds.has(ctxNode.id)),
    isMale: ctxNode.type === "male",
    isPregnancy,
    isSab,
    isUnknown: ctxNode.type === "unknown",
    isEndpoint: isPregnancy || isSab,
    hasPartner: relation.hasPartner,
    hasParents: relation.hasParents,
    hasChildren: relation.hasChildren,
    otherProband: relation.otherProband,
    contextSummary,
  };
}
