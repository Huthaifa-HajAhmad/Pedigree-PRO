import { buildNodeMap, isFixedNode } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";

/**
 * Sorted x positions of each row, built once per pass so that "is anyone between
 * these two people?" can be answered with a binary search.
 */
function buildRowXIndex(nodes: LayoutNode[], rowKeyOf: (node: LayoutNode) => number): Map<number, number[]> {
  const rows = new Map<number, number[]>();
  for (const node of nodes) {
    const key = rowKeyOf(node);
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key)!.push(node.x);
  }
  for (const xs of rows.values()) xs.sort((a, b) => a - b);
  return rows;
}

/** True when at least one sorted x lies strictly between lo and hi. */
function hasXStrictlyBetween(sortedXs: number[], lo: number, hi: number): boolean {
  let low = 0;
  let high = sortedXs.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (sortedXs[mid]! <= lo) low = mid + 1; else high = mid;
  }
  return low < sortedXs.length && sortedXs[low]! < hi;
}

/**
 * Gap between the two partners of each couple, keyed by both id orders.
 * A couple keeps its input spread when either partner is fixed (pinned or excluded),
 * or when both partners have parents in the pedigree (a union within one family)
 * and no other person in their row sits between them. Every other couple, such as
 * a married-in spouse, uses the couple spacing.
 */
export function getCoupleGaps(nodes: LayoutNode[], edges: EdgeSubset[], adj: AdjacencyMaps,
  fixedIds: Set<string>, coupleSpacing: number, rowKeyOf: (node: LayoutNode) => number): Map<string, number> {
  const nodeMap = buildNodeMap(nodes);
  const rowXs = buildRowXIndex(nodes, rowKeyOf);
  const gaps = new Map<string, number>();
  for (const edge of edges) {
    if (edge.type === "parent-child") continue;
    const source = nodeMap.get(edge.sourceId);
    const target = nodeMap.get(edge.targetId);
    if (!source || !target) continue;
    const gap = coupleGapOf(source, target, adj, fixedIds, coupleSpacing, rowXs.get(rowKeyOf(source)) ?? []);
    gaps.set(`${source.id}\0${target.id}`, gap);
    gaps.set(`${target.id}\0${source.id}`, gap);
  }
  return gaps;
}

function hasParentsIn(id: string, adj: AdjacencyMaps): boolean {
  return (adj.parentsOf.get(id)?.length ?? 0) > 0;
}

/** The gap for one couple: the couple spacing, or the existing spread when the couple must keep it. */
function coupleGapOf(source: LayoutNode, target: LayoutNode, adj: AdjacencyMaps, fixedIds: Set<string>,
  coupleSpacing: number, rowXsOfSource: number[]): number {
  const lo = Math.min(source.x, target.x);
  const hi = Math.max(source.x, target.x);
  const sameFamily = hasParentsIn(source.id, adj) && hasParentsIn(target.id, adj) && !hasXStrictlyBetween(rowXsOfSource, lo, hi);
  const keepSpread = isFixedNode(source, fixedIds) || isFixedNode(target, fixedIds) || sameFamily;
  return keepSpread ? Math.max(coupleSpacing, hi - lo) : coupleSpacing;
}
