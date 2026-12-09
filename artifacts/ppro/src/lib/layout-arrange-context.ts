import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";

/** Inputs shared by the stages of one arrange (computeAutoLayout) call. */
export interface ArrangeContext {
  nodeGap: number;
  hSpacing: number;
  coupleSpacing: number;
  groupGap: number;
  twinGapMono: number;
  twinGapDizygotic: number;
  effectiveCenterX: number;
  nodeMap: Map<string, LayoutNode>;
  knownPos: Map<string, { x: number; y: number }>;
  coupleEdgeMap: Map<string, EdgeSubset>;
  genOf: Map<string, number>;
  adj: AdjacencyMaps;
}

/** Left margin: an arranged person is never placed further left than this. */
export const DEFAULT_LEFT_MARGIN = 120;

export function getTwinInfo(
  nodeId: string,
  twinGroupOf: Map<string, string | undefined>,
  twinTypeOf: Map<string, "m" | "d" | undefined>
) {
  const group = twinGroupOf.get(nodeId);
  return group ? { group, type: twinTypeOf.get(nodeId) } : null;
}

/**
 * Returns the X positions of all effective parents of a node.
 * "Effective parents" = direct parents from parent-child edges + their
 * couple partners. This ensures children center under the whole couple
 * even if only one parent has a parent-child edge.
 */
export function getEffectiveParentXs(
  childId: string,
  parentsOf: Map<string, string[]>,
  couplesOf: Map<string, string[]>,
  knownPos: Map<string, { x: number; y: number }>,
  nodeMap: Map<string, LayoutNode>
): number[] {
  const effectiveIds = new Set<string>(parentsOf.get(childId) ?? []);
  for (const pid of [...effectiveIds]) {
    for (const partnerId of couplesOf.get(pid) ?? []) {
      effectiveIds.add(partnerId);
    }
  }
  const xs: number[] = [];
  for (const pid of effectiveIds) {
    const pos = knownPos.get(pid) ?? nodeMap.get(pid);
    if (pos) xs.push(pos.x);
  }
  return xs;
}

export function avgParentX(
  ids: string[],
  parentsOf: Map<string, string[]>,
  couplesOf: Map<string, string[]>,
  knownPos: Map<string, { x: number; y: number }>,
  nodeMap: Map<string, LayoutNode>,
  effectiveCenterX: number
): number {
  const xs: number[] = [];
  for (const id of ids) {
    xs.push(...getEffectiveParentXs(id, parentsOf, couplesOf, knownPos, nodeMap));
  }
  return xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : effectiveCenterX;
}
