import type { LayoutNode } from "./layout-shared";

// Decides whether two spouses should swap sides, based on the average x of each person's
// parents and of their children from another marriage.

/**
 * Average x of a person's parents and of their children who have a different spouse.
 * Returns undefined when there are no such people, or none of them has a position.
 */
function neighbourAverageX(nodeId: string, spouseId: string, parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>, nodeMap: Map<string, LayoutNode>,
  knownPos?: Map<string, { x: number; y: number }>): number | undefined {
  const parentIds = parentsOf.get(nodeId) ?? [];
  const neighborIds = [...parentIds, ...childrenWithOtherSpouse(nodeId, spouseId, childrenOf, parentsOf)];
  if (neighborIds.length === 0) return undefined;

  let sumX = 0;
  let count = 0;
  for (const id of neighborIds) {
    const pos = knownPos?.get(id) ?? nodeMap.get(id);
    if (pos) {
      sumX += pos.x;
      count++;
    }
  }
  return count > 0 ? sumX / count : undefined;
}

/** Children of `nodeId` who have exactly two parents, neither of which is `spouseId`. */
function childrenWithOtherSpouse(nodeId: string, spouseId: string, childrenOf: Map<string, string[]>,
  parentsOf: Map<string, string[]>): string[] {
  const otherChildrenIds: string[] = [];
  for (const cId of childrenOf.get(nodeId) ?? []) {
    const pIds = parentsOf.get(cId) ?? [];
    if (pIds.length === 2 && !pIds.includes(spouseId)) {
      otherChildrenIds.push(cId);
    }
  }
  return otherChildrenIds;
}

export function evaluateCostAwareInversion(
  nodeId1: string,
  nodeId2: string,
  nodeMap: Map<string, LayoutNode>,
  parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>,
  knownPos?: Map<string, { x: number; y: number }>
): boolean {
  const n1 = nodeMap.get(nodeId1);
  const n2 = nodeMap.get(nodeId2);
  if (!n1 || !n2) return false;

  const avgX1 = neighbourAverageX(nodeId1, nodeId2, parentsOf, childrenOf, nodeMap, knownPos);
  const avgX2 = neighbourAverageX(nodeId2, nodeId1, parentsOf, childrenOf, nodeMap, knownPos);

  if (avgX1 !== undefined && avgX2 !== undefined) {
    const isNode1Male = n1.type === "male";
    if (isNode1Male) {
      // Normal: male on left of female -> male.x < female.x -> avgX1 < avgX2
      // Inverted: female on left of male -> female.x < male.x -> avgX2 < avgX1
      return avgX1 > avgX2;
    } else {
      // Normal: female on right of male -> female.x > male.x -> avgX1 > avgX2
      // Inverted: female on left of male -> female.x < male.x -> avgX1 < avgX2
      return avgX1 < avgX2;
    }
  }

  return false;
}
