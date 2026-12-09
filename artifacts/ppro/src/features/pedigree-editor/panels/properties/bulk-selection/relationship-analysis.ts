import { isPartnerEdge } from "./bulk-helpers";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Ids of a node's parents, read from its parent-child edges. */
export function parentIdsOf(id: string, canvasEdges: PedigreeEdge[]): string[] {
  return canvasEdges.filter((e) => e.type === "parent-child" && e.targetId === id).map((e) => e.sourceId);
}

/** Every ancestor id of a node. The `visited` set stops the walk from going round in a loop. */
export function ancestorIdsOf(id: string, canvasEdges: PedigreeEdge[], visited = new Set<string>()): Set<string> {
  const ancestors = new Set<string>();
  for (const parentId of parentIdsOf(id, canvasEdges)) {
    if (!visited.has(parentId)) {
      visited.add(parentId);
      ancestors.add(parentId);
      for (const ancestorId of ancestorIdsOf(parentId, canvasEdges, visited)) {
        ancestors.add(ancestorId);
      }
    }
  }
  return ancestors;
}

/** True when there are at least two nodes and they all have the same parents. Nodes with no parents are not siblings. */
export function areSiblingNodes(nodes: Pick<PedigreeNode, "id">[], canvasEdges: PedigreeEdge[]): boolean {
  if (nodes.length < 2) return false;
  const parentKey = (node: Pick<PedigreeNode, "id">) => parentIdsOf(node.id, canvasEdges).sort().join("|");
  const firstKey = parentKey(nodes[0]!);
  if (!firstKey) return false;
  return nodes.every((node) => parentKey(node) === firstKey);
}

/** True when some node has both `p1Id` and `p2Id` as parents. */
export function haveChildTogether(p1Id: string, p2Id: string, canvasNodes: Pick<PedigreeNode, "id">[], canvasEdges: PedigreeEdge[]): boolean {
  return canvasNodes.some((child) => {
    const parents = parentIdsOf(child.id, canvasEdges);
    return parents.includes(p1Id) && parents.includes(p2Id);
  });
}

export type RelationshipFacts = {
  hasRelEdge: boolean;
  isDirectParentChild: boolean;
  isSibling: boolean;
  isGeneticRelative: boolean;
  hasNoParents: boolean;
  isBlocked: boolean;
};

/** How two selected nodes are related. Decides which relationship buttons are offered. */
export function analyzeRelationship(
  a: Pick<PedigreeNode, "id">,
  b: Pick<PedigreeNode, "id">,
  canvasEdges: PedigreeEdge[],
): RelationshipFacts {
  const parentsA = parentIdsOf(a.id, canvasEdges);
  const parentsB = parentIdsOf(b.id, canvasEdges);
  const ancestorsA = ancestorIdsOf(a.id, canvasEdges);
  const ancestorsB = ancestorIdsOf(b.id, canvasEdges);

  const isDirectParentChild = ancestorsA.has(b.id) || ancestorsB.has(a.id);
  const isSibling = parentsA.length > 0 && parentsB.length > 0 && parentsA.some((p) => parentsB.includes(p));
  const shareAncestor = Array.from(ancestorsA).some((ancestor) => ancestorsB.has(ancestor));
  const isGeneticRelative = shareAncestor && !isSibling && !isDirectParentChild;
  const hasNoParents = parentsA.length === 0 && parentsB.length === 0;
  const hasRelEdge = canvasEdges.some((e) =>
    isPartnerEdge(e) && ((e.sourceId === a.id && e.targetId === b.id) || (e.sourceId === b.id && e.targetId === a.id)),
  );

  return {
    hasRelEdge,
    isDirectParentChild,
    isSibling,
    isGeneticRelative,
    hasNoParents,
    isBlocked: isDirectParentChild || isSibling,
  };
}
