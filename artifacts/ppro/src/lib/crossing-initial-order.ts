import type { AdjacencyMaps, LayoutNode } from "./layout-shared";

/** The leftmost and rightmost x of a cluster (a couple or twin group in one row). */
function clusterSpan(cluster: LayoutNode[]): { lo: number; hi: number } {
  let lo = Infinity;
  let hi = -Infinity;
  for (const n of cluster) {
    lo = Math.min(lo, n.x);
    hi = Math.max(hi, n.x);
  }
  return { lo, hi };
}

/**
 * The average x of the cluster's parents. A cluster with no placed parents
 * (for example, founders) keeps its own average x, so it stays where it is.
 */
function parentAverageX(cluster: LayoutNode[], adj: AdjacencyMaps, positions: Map<string, LayoutNode>): number {
  let sum = 0;
  let count = 0;
  for (const person of cluster) {
    for (const parentId of adj.parentsOf.get(person.id) ?? []) {
      const parent = positions.get(parentId);
      if (parent) {
        sum += parent.x;
        count++;
      }
    }
  }
  if (count > 0) return sum / count;
  return cluster.reduce((total, n) => total + n.x, 0) / cluster.length;
}

/**
 * Puts the clusters of one generation row in the order of their parents, left to right.
 * The clusters go into the same slots as before: the row keeps its left edge, and the gap
 * after each slot stays the same. Each cluster keeps its own internal spacing, so couples
 * and twins move as one unit. Changes the clusters' x positions in place.
 */
export function orderClustersByParentBarycentre(clusters: LayoutNode[][], adj: AdjacencyMaps,
  positions: Map<string, LayoutNode>): void {
  if (clusters.length < 2) return;
  const spans = clusters.map(clusterSpan);
  const gaps = spans.slice(1).map((span, i) => span.lo - spans[i]!.hi);
  const keys = new Map(clusters.map(c => [c, parentAverageX(c, adj, positions)]));
  const sorted = [...clusters].sort((a, b) => keys.get(a)! - keys.get(b)!);
  let cursor = spans[0]!.lo;
  sorted.forEach((cluster, slot) => {
    const span = clusterSpan(cluster);
    const shift = cursor - span.lo;
    for (const n of cluster) n.x += shift;
    cursor = span.hi + shift + (gaps[slot] ?? 0);
  });
  clusters.splice(0, clusters.length, ...sorted);
}

/**
 * Reorders the row by parents only when `crossingsOf` reports fewer crossings afterwards.
 * A tie keeps the old order, so a row that is already fine does not move.
 */
export function orderClustersIfItHelps(clusters: LayoutNode[][], adj: AdjacencyMaps,
  positions: Map<string, LayoutNode>, crossingsOf: () => number): void {
  const before = crossingsOf();
  const originalOrder = [...clusters];
  const originalX = clusters.flat().map(n => [n, n.x] as const);
  orderClustersByParentBarycentre(clusters, adj, positions);
  if (crossingsOf() < before) return;
  clusters.splice(0, clusters.length, ...originalOrder);
  for (const [n, x] of originalX) n.x = x;
}
