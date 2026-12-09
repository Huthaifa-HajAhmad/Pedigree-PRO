import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

/** True for edges that link two partners (couple, consanguinity, divorced or separated). */
export function isCoupleEdge(edge: PedigreeEdge): boolean {
  return edge.type === "couple" || edge.type === "consanguinity" || edge.type === "divorced" || edge.type === "separated";
}

/** A key for an unordered pair of node ids, so (a, b) and (b, a) give the same key. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

/** The name used in messages: the node's label, or its id when the label is empty or the node is missing. */
export function nodeName(nodes: PedigreeNode[], id: string): string {
  return nodes.find((n) => n.id === id)?.label || id;
}

/** Maps each child id to the ids of its parents, in edge order. Only edges where both ends exist are used. */
export function parentIdsByChild(edges: PedigreeEdge[], nodeSet: Set<string>): Map<string, string[]> {
  const childParentIds = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.type === "parent-child" && nodeSet.has(edge.sourceId) && nodeSet.has(edge.targetId)) {
      if (!childParentIds.has(edge.targetId)) childParentIds.set(edge.targetId, []);
      childParentIds.get(edge.targetId)!.push(edge.sourceId);
    }
  }
  return childParentIds;
}
