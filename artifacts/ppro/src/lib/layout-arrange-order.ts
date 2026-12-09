import type { EdgeSubset as LayoutEdge, LayoutNode } from "./layout-shared";
import { evaluateCostAwareInversion } from "./layout-inversion";
import { avgParentX, getTwinInfo } from "./layout-arrange-context";

type Point = { x: number; y: number };

/** Lookup tables that the group-sorting steps read. Built once per call. */
interface GroupSortContext {
  nodeIdsSet: Set<string>;
  indexMap: Map<string, number>;
  ownParentX: number;
  couplesOf: Map<string, string[]>;
  childrenOf: Map<string, string[]>;
  parentsOf: Map<string, string[]>;
  knownPos: Map<string, Point>;
  nodeMap: Map<string, LayoutNode>;
  effectiveCenterX: number;
}

/** Orders one generation's people so that partners sit together and twins are kept as one block. */
export function orderNodesForGen(
  nodeIds: string[],
  couplesOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>,
  parentsOf: Map<string, string[]>,
  knownPos: Map<string, Point>,
  nodeMap: Map<string, LayoutNode>,
  coupleEdgeMap: Map<string, LayoutEdge>,
  effectiveCenterX: number,
  twinGroupOf: Map<string, string | undefined>,
  twinTypeOf: Map<string, "m" | "d" | undefined>,
): string[] {
  const nodeIdsSet = new Set(nodeIds);
  const groups = buildCoupleGroups(nodeIds, nodeIdsSet, couplesOf, nodeMap, coupleEdgeMap, parentsOf, childrenOf, knownPos);
  const mergedGroups = mergeTwinGroups(groups, twinGroupOf, twinTypeOf, couplesOf, nodeMap);
  const ctx: GroupSortContext = {
    nodeIdsSet,
    indexMap: new Map<string, number>(nodeIds.map((id, i) => [id, i])),
    ownParentX: avgParentX(nodeIds, parentsOf, couplesOf, knownPos, nodeMap, effectiveCenterX),
    couplesOf, childrenOf, parentsOf, knownPos, nodeMap, effectiveCenterX,
  };
  mergedGroups.sort((a, b) => compareGroups(a, b, ctx));
  return mergedGroups.flat();
}

/** Puts each person with their partner in the same group. Partners are ordered by type, male first unless inverted. */
function buildCoupleGroups(
  nodeIds: string[],
  nodeIdsSet: Set<string>,
  couplesOf: Map<string, string[]>,
  nodeMap: Map<string, LayoutNode>,
  coupleEdgeMap: Map<string, LayoutEdge>,
  parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>,
  knownPos: Map<string, Point>,
): string[][] {
  const seen = new Set<string>();
  const groups: string[][] = [];
  for (const id of nodeIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    const partners = (couplesOf.get(id) ?? []).filter(
      (p) => nodeIdsSet.has(p) && !seen.has(p)
    );
    const partnerGroup = [id];
    for (const p of partners) {
      seen.add(p);
      partnerGroup.push(p);
    }
    if (partnerGroup.length > 1) {
      partnerGroup.sort((a, b) => comparePartners(a, b, nodeMap, coupleEdgeMap, parentsOf, childrenOf, knownPos));
    }
    groups.push(partnerGroup);
  }
  return groups;
}

/** Sort rule for two partners: the one with the matching sex comes first, unless the couple is inverted. */
function comparePartners(
  a: string,
  b: string,
  nodeMap: Map<string, LayoutNode>,
  coupleEdgeMap: Map<string, LayoutEdge>,
  parentsOf: Map<string, string[]>,
  childrenOf: Map<string, string[]>,
  knownPos: Map<string, Point>,
): number {
  const p1 = nodeMap.get(a);
  const p2 = nodeMap.get(b);
  if (!p1 || !p2) return 0;

  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  const edge = coupleEdgeMap.get(key);
  let isInverted = edge?.inverted;
  if (isInverted === undefined) {
    isInverted = evaluateCostAwareInversion(a, b, nodeMap, parentsOf, childrenOf, knownPos);
  }

  if (p1.type !== p2.type) {
    if (isInverted) {
      return p1.type === "female" ? -1 : 1;
    }
    return p1.type === "male" ? -1 : 1;
  }
  return 0;
}

/** Joins the groups of each twin set into one block. Groups with no twin are kept as they are. */
function mergeTwinGroups(
  groups: string[][],
  twinGroupOf: Map<string, string | undefined>,
  twinTypeOf: Map<string, "m" | "d" | undefined>,
  couplesOf: Map<string, string[]>,
  nodeMap: Map<string, LayoutNode>,
): string[][] {
  const twinClusters = new Map<string, string[][]>();
  const nonTwinGroups: string[][] = [];

  for (const g of groups) {
    const childId = g.find((id) => twinGroupOf.has(id));
    const twinInfo = childId ? getTwinInfo(childId, twinGroupOf, twinTypeOf) : null;
    if (twinInfo) {
      if (!twinClusters.has(twinInfo.group)) {
        twinClusters.set(twinInfo.group, []);
      }
      twinClusters.get(twinInfo.group)!.push(g);
    } else {
      nonTwinGroups.push(g);
    }
  }

  const mergedGroups: string[][] = [...nonTwinGroups];
  for (const [twinGroup, memberGroups] of twinClusters.entries()) {
    mergedGroups.push(mergeTwinCluster(twinGroup, memberGroups, twinGroupOf, couplesOf, nodeMap));
  }
  return mergedGroups;
}

/**
 * Builds one row segment for a twin set. The first twin takes its spouses on the left,
 * every later twin takes its spouses on the right.
 */
function mergeTwinCluster(
  twinGroup: string,
  memberGroups: string[][],
  twinGroupOf: Map<string, string | undefined>,
  couplesOf: Map<string, string[]>,
  nodeMap: Map<string, LayoutNode>,
): string[] {
  const clusterTwins = memberGroups.flatMap((g) => g.filter((id) => twinGroupOf.get(id) === twinGroup));
  const clusterSpouses = memberGroups.flatMap((g) => g.filter((id) => twinGroupOf.get(id) !== twinGroup));

  clusterTwins.sort((a, b) => {
    const p1 = nodeMap.get(a);
    const p2 = nodeMap.get(b);
    if (p1 && p2 && p1.type !== p2.type) {
      return p1.type === "male" ? -1 : 1;
    }
    return a.localeCompare(b);
  });

  const mergedCluster: string[] = [];
  for (let i = 0; i < clusterTwins.length; i++) {
    const tc = clusterTwins[i];
    if (tc === undefined) continue;
    const tcSpouses = (couplesOf.get(tc) ?? []).filter((p) => clusterSpouses.includes(p));

    if (i === 0) {
      mergedCluster.push(...tcSpouses);
      mergedCluster.push(tc);
    } else {
      mergedCluster.push(tc);
      mergedCluster.push(...tcSpouses);
    }
  }
  return mergedCluster;
}

/** Sort order for groups in one row: by spouse offset, then by parent x, then by sibling order. */
function compareGroups(a: string[], b: string[], ctx: GroupSortContext): number {
  const aOffset = spouseOffset(a, ctx);
  const bOffset = spouseOffset(b, ctx);
  if (Math.abs(aOffset - bOffset) > 1) {
    return aOffset - bOffset;
  }

  const aX = avgParentX(a, ctx.parentsOf, ctx.couplesOf, ctx.knownPos, ctx.nodeMap, ctx.effectiveCenterX);
  const bX = avgParentX(b, ctx.parentsOf, ctx.couplesOf, ctx.knownPos, ctx.nodeMap, ctx.effectiveCenterX);
  if (Math.abs(aX - bX) > 1) {
    return aX - bX;
  }

  // Tie-breaker: preserve canonical sibling order from parent-child edges
  const idxA = siblingIndexOf(a, ctx);
  const idxB = siblingIndexOf(b, ctx);
  if (idxA === idxB) {
    const originalIdxA = Math.min(...a.map((id) => ctx.indexMap.get(id) ?? 999));
    const originalIdxB = Math.min(...b.map((id) => ctx.indexMap.get(id) ?? 999));
    return originalIdxA - originalIdxB;
  }
  return idxA - idxB;
}

/** How far the group's spouses sit from this row's parents, summed over the group. Negative means left. */
function spouseOffset(groupIds: string[], ctx: GroupSortContext): number {
  let offset = 0;
  for (const id of groupIds) {
    const partners = ctx.couplesOf.get(id) ?? [];
    for (const p of partners) {
      if (!ctx.nodeIdsSet.has(p)) {
        const spouseParentX = avgParentX([p], ctx.parentsOf, ctx.couplesOf, ctx.knownPos, ctx.nodeMap, ctx.effectiveCenterX);
        offset += (spouseParentX - ctx.ownParentX);
      }
    }
  }
  return offset;
}

/** Position of the group among its parent's children. Falls back to the input order when no parent is known. */
function siblingIndexOf(groupIds: string[], ctx: GroupSortContext): number {
  const indices = groupIds.map((id) => {
    const pIds = ctx.parentsOf.get(id) ?? [];
    if (pIds.length === 0) return 999;
    const pid = pIds[0]!;
    const children = ctx.childrenOf.get(pid) ?? [];
    const idx = children.indexOf(id);
    return idx !== -1 ? idx : 999;
  });
  const minIdx = Math.min(...indices);
  if (minIdx === 999) {
    return Math.min(...groupIds.map((id) => ctx.indexMap.get(id) ?? 999));
  }
  return minIdx;
}
