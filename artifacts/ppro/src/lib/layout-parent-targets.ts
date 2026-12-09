import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { evaluateCostAwareInversion } from "./layout-inversion";

/** What the target calculation reads. Built once per recentering call. */
export interface ParentTargetEnv {
  edges: EdgeSubset[];
  excludeIds?: Set<string>;
  coupleEdgeMap?: Map<string, EdgeSubset>;
  adj: AdjacencyMaps;
  nodeMap: Map<string, LayoutNode>;
  nodeGap: number;
}

/**
 * The x each parent should move to so that the parents sit over their children.
 * A parent who is pinned, excluded, or has an anchored parent keeps its place where it can.
 */
export function parentTargetsOf<T extends LayoutNode>(parents: T[], childCenter: number, parentCenter: number,
  env: ParentTargetEnv): Map<string, number> {
  const parentTargets = new Map<string, number>();
  if (parents.length === 2) {
    coupleParentTargets(parents[0]!, parents[1]!, childCenter, env, parentTargets);
  } else if (parents.length === 1) {
    parentTargets.set(parents[0]!.id, childCenter);
  } else {
    const bulkShift = childCenter - parentCenter;
    for (const p of parents) {
      parentTargets.set(p.id, p.x + bulkShift);
    }
  }
  return parentTargets;
}

/** Targets for the two parents of one couple. They are placed left and right in the order the couple's inversion implies. */
function coupleParentTargets<T extends LayoutNode>(p1: T, p2: T, childCenter: number, env: ParentTargetEnv,
  parentTargets: Map<string, number>): void {
  const isInverted = isCoupleInverted(p1, p2, env);
  const sortedParents = [p1, p2].sort((a, b) => {
    if (isInverted) {
      if (a.type === "female" && b.type === "male") return -1;
      if (a.type === "male" && b.type === "female") return 1;
    } else {
      if (a.type === "male" && b.type === "female") return -1;
      if (a.type === "female" && b.type === "male") return 1;
    }
    return a.x - b.x;
  });
  const left = sortedParents[0]!;
  const right = sortedParents[1]!;
  const { edges, excludeIds, nodeGap } = env;

  const leftAnchored = isAnchoredParent(left, edges, excludeIds);
  const rightAnchored = isAnchoredParent(right, edges, excludeIds);

  if (leftAnchored && rightAnchored) {
    // Both parents are anchored (e.g., both have parents of their own or are pinned).
    // We keep their current positions as-is, naturally preserving any existing horizontal inversion.
    parentTargets.set(left.id, left.x);
    parentTargets.set(right.id, right.x);
  } else if (leftAnchored) {
    parentTargets.set(left.id, left.x);
    parentTargets.set(right.id, left.x + nodeGap);
  } else if (rightAnchored) {
    parentTargets.set(right.id, right.x);
    parentTargets.set(left.id, right.x - nodeGap);
  } else {
    parentTargets.set(left.id, childCenter - nodeGap / 2);
    parentTargets.set(right.id, childCenter + nodeGap / 2);
  }
}

/** A parent is anchored when it is pinned, excluded, or has parents of its own, so it should not be moved for centring. */
function isAnchoredParent(parent: LayoutNode, edges: EdgeSubset[], excludeIds: Set<string> | undefined): boolean {
  const hasParents = edges.some(e => e.type === "parent-child" && e.targetId === parent.id);
  return Boolean(parent.pinned || excludeIds?.has(parent.id) || hasParents);
}

/** Whether a couple is stored inverted: the edge's own flag when set, otherwise a cost-based guess. */
function isCoupleInverted(p1: LayoutNode, p2: LayoutNode, env: ParentTargetEnv): boolean {
  const coupleEdge = findCoupleEdge(p1, p2, env);
  const inverted = coupleEdge?.inverted;
  if (inverted !== undefined) return inverted;
  return evaluateCostAwareInversion(p1.id, p2.id, env.nodeMap, env.adj.parentsOf, env.adj.childrenOf);
}

/** The couple edge between two people. Uses the prebuilt map when the caller has one. */
function findCoupleEdge(p1: LayoutNode, p2: LayoutNode, env: ParentTargetEnv): EdgeSubset | undefined {
  if (env.coupleEdgeMap) {
    const key = p1.id < p2.id ? (p1.id + "|" + p2.id) : (p2.id + "|" + p1.id);
    return env.coupleEdgeMap.get(key);
  }
  return env.edges.find(
    (e) =>
      (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") &&
      ((e.sourceId === p1.id && e.targetId === p2.id) || (e.sourceId === p2.id && e.targetId === p1.id))
  );
}
