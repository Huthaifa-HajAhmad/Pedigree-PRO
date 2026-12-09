import { LayoutNode, EdgeSubset, AdjacencyMaps, buildAdjacency } from "./layout-shared";
import { orderClustersIfItHelps } from "./crossing-initial-order";
import { countIncidentCrossings, segmentsCross } from "./crossing-count";
import type { Segment } from "./crossing-count";

/** Edges and per-edge flags shared by every row the minimiser checks. */
interface CrossingState {
  segments: Segment[];
  /** Segment indexes touching each person. */
  incident: Map<string, number[]>;
  /** Flags the edges that touch the two clusters being tested. Reused for every pair, and reset after each one. */
  isDynamic: Uint8Array;
  excludeIds: Set<string>;
}

/**
 * Crossings among the segments that touch this row's people. Reordering the row only moves those
 * segments' ends. Segments from other rows share no band with them, so they are left out.
 */
function countRowCrossings(clusters: LayoutNode[][], segments: Segment[], incident: Map<string, number[]>): number {
  const rowIndices = new Set<number>();
  for (const cluster of clusters) {
    for (const n of cluster) for (const index of incident.get(n.id) ?? []) rowIndices.add(index);
  }
  const rowSegments = [...rowIndices].map(index => segments[index]!);
  let crossings = 0;
  for (let i = 0; i < rowSegments.length; i++) {
    for (let j = i + 1; j < rowSegments.length; j++) {
      if (segmentsCross(rowSegments[i]!, rowSegments[j]!)) crossings++;
    }
  }
  return crossings;
}

export function minimizeCrossings<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  genIndexOf?: Map<string, number>,
  excludeIds?: Set<string>,
  maxSweeps = 15,
  adjacency?: AdjacencyMaps,
  options: { orderByParents?: boolean } = {},
): T[] {
  if (!genIndexOf) return nodes;

  const result = nodes.map(n => ({ ...n }));
  if (edges.length === 0) return result;
  const adj = adjacency ?? buildAdjacency(nodes, edges);
  const resultNodeMap = new Map(result.map(n => [n.id, n]));
  const { segments, incident } = buildSegments(edges, resultNodeMap);
  const state: CrossingState = {
    segments, incident, isDynamic: new Uint8Array(segments.length), excludeIds: excludeIds ?? new Set<string>(),
  };

  const pass: RowPass<T> = {
    resultNodeMap, genIndexOf, adj, state, maxSweeps, orderByParents: Boolean(options.orderByParents),
  };
  // When ordering by parents, rows go top to bottom so each row sees its parents' final order.
  for (const [gen, genNodes] of rowsByGeneration(nodes, genIndexOf, options.orderByParents)) {
    sweepRow(genNodes, gen, pass);
  }

  return result;
}

/** Everything one row pass reads. Built once per minimiser call. */
interface RowPass<T extends LayoutNode> {
  resultNodeMap: Map<string, T>;
  genIndexOf: Map<string, number>;
  adj: AdjacencyMaps;
  state: CrossingState;
  maxSweeps: number;
  orderByParents: boolean;
}

/** Reorders the clusters of one generation row to reduce crossings. Rows with one cluster are left alone. */
function sweepRow<T extends LayoutNode>(genNodes: T[], gen: number, pass: RowPass<T>): void {
  if (genNodes.length <= 1) return;
  const { resultNodeMap, genIndexOf, adj, state } = pass;

  const clusters = clusterRow(genNodes, gen, resultNodeMap, genIndexOf, adj);
  if (clusters.length <= 1) return;

  // Try parent order, and keep it only if it removes crossings. Rows with a pinned or excluded person keep their order.
  if (pass.orderByParents && !clusters.some(c => c.some(n => isFixedPerson(n, state.excludeIds)))) {
    orderClustersIfItHelps(clusters, adj, resultNodeMap, () => countRowCrossings(clusters, state.segments, state.incident));
  }
  sweepClusters(clusters, state, pass.maxSweeps);
}

/** One segment per edge whose two ends are both in the result. Also lists the segments touching each person. */
function buildSegments<T extends LayoutNode>(edges: EdgeSubset[], resultNodeMap: Map<string, T>): {
  segments: Segment[];
  incident: Map<string, number[]>;
} {
  const segments: Segment[] = [];
  const incident = new Map<string, number[]>();
  for (const edge of edges) {
    const source = resultNodeMap.get(edge.sourceId);
    const target = resultNodeMap.get(edge.targetId);
    if (!source || !target) continue;
    const index = segments.length;
    segments.push({ source, target });
    for (const id of new Set([edge.sourceId, edge.targetId])) {
      const indices = incident.get(id);
      if (indices) indices.push(index);
      else incident.set(id, [index]);
    }
  }
  return { segments, incident };
}

/** The generation rows, from the people that have a generation index. Sorted top to bottom when asked. */
function rowsByGeneration<T extends LayoutNode>(nodes: T[], genIndexOf: Map<string, number>,
  orderByParents: boolean | undefined): [number, T[]][] {
  const genGroups = new Map<number, T[]>();
  for (const n of nodes) {
    const gen = genIndexOf.get(n.id);
    if (gen !== undefined) {
      if (!genGroups.has(gen)) genGroups.set(gen, []);
      genGroups.get(gen)!.push(n);
    }
  }

  const rows = [...genGroups.entries()];
  if (orderByParents) rows.sort(([a], [b]) => a - b);
  return rows;
}

/** A person whose position the minimiser must not change: pinned, or excluded from this layout pass. */
function isFixedPerson(n: LayoutNode, excludeIds: Set<string>): boolean {
  return Boolean(n.pinned) || excludeIds.has(n.id);
}

/** Groups one row into contiguous clusters (couples and twins), each in left-to-right order. */
function clusterRow<T extends LayoutNode>(genNodes: T[], gen: number, resultNodeMap: Map<string, T>,
  genIndexOf: Map<string, number>, adj: AdjacencyMaps): T[][] {
  // Group into contiguous clusters (couples and twins)
  const visited = new Set<string>();
  const clusters: T[][] = [];

  // Sort initially by X coordinate
  const sortedGenNodes = [...genNodes].sort((a, b) => {
    const na = resultNodeMap.get(a.id)!;
    const nb = resultNodeMap.get(b.id)!;
    return na.x - nb.x;
  });

  for (const n of sortedGenNodes) {
    if (visited.has(n.id)) continue;
    const cluster: T[] = [];
    const queue = [n.id];
    visited.add(n.id);
    let head = 0;
    while (head < queue.length) {
      const currId = queue[head]!;
      head++;
      const currNode = resultNodeMap.get(currId)!;
      cluster.push(currNode);

      const partners = adj.couplesOf.get(currId) ?? [];
      const twins = adj.twinsOf.get(currId) ?? [];
      const neighbors = [...partners, ...twins];

      for (const neighId of neighbors) {
        if (!visited.has(neighId)) {
          const neighNode = resultNodeMap.get(neighId);
          if (neighNode && genIndexOf.get(neighId) === gen) {
            visited.add(neighId);
            queue.push(neighId);
          }
        }
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}

/** Swaps neighbouring clusters while each swap removes crossings. Repeats up to `maxSweeps` times. */
function sweepClusters<T extends LayoutNode>(clusters: T[][], state: CrossingState, maxSweeps: number): void {
  let changed = true;
  let sweeps = 0;
  while (changed && sweeps < maxSweeps) {
    changed = false;
    sweeps++;

    for (let i = 0; i < clusters.length - 1; i++) {
      if (trySwapAdjacent(clusters, i, state)) changed = true;
    }
  }
}

/**
 * Tests whether putting clusters i and i+1 in reverse order removes crossings. If it does, the clusters
 * are swapped in the list and true is returned. Otherwise every position is put back and false is returned.
 */
function trySwapAdjacent<T extends LayoutNode>(clusters: T[][], i: number, state: CrossingState): boolean {
  const { segments, incident, isDynamic, excludeIds } = state;
  const c1 = clusters[i]!;
  const c2 = clusters[i + 1]!;

  const hasPinned = c1.some(n => isFixedPerson(n, excludeIds)) || c2.some(n => isFixedPerson(n, excludeIds));
  if (hasPinned) return false;

  if (segments.length < 2) return false;
  const dynamicIndices = markDynamicSegments([...c1, ...c2], incident, isDynamic);
  if (dynamicIndices.length === 0) return false;
  const initialCrossings = countIncidentCrossings(segments, isDynamic);

  const { min: minX1, max: maxX1 } = xExtent(c1);
  const { min: minX2, max: maxX2 } = xExtent(c2);
  const c1Offsets = c1.map(n => n.x - minX1);
  const c2Offsets = c2.map(n => n.x - minX2);

  const totalWidth2 = maxX2 - minX2;
  const gap = minX2 - maxX1;

  const newMinX2 = minX1;
  const newMinX1 = minX1 + totalWidth2 + gap;

  placeCluster(c1, newMinX1, c1Offsets);
  placeCluster(c2, newMinX2, c2Offsets);

  const swappedCrossings = countIncidentCrossings(segments, isDynamic);
  for (const index of dynamicIndices) isDynamic[index] = 0;

  if (swappedCrossings < initialCrossings) {
    clusters[i] = c2;
    clusters[i + 1] = c1;
    return true;
  }
  placeCluster(c1, minX1, c1Offsets);
  placeCluster(c2, minX2, c2Offsets);
  return false;
}

/** Flags every segment touching these people, and returns the indexes that were newly flagged. */
function markDynamicSegments<T extends LayoutNode>(nodes: T[], incident: Map<string, number[]>, isDynamic: Uint8Array): number[] {
  const dynamicIndices: number[] = [];
  for (const node of nodes) {
    for (const index of incident.get(node.id) ?? []) {
      if (isDynamic[index]) continue;
      isDynamic[index] = 1;
      dynamicIndices.push(index);
    }
  }
  return dynamicIndices;
}

/** The smallest and largest x in a cluster. */
function xExtent<T extends LayoutNode>(cluster: T[]): { min: number; max: number } {
  const xs = cluster.map(n => n.x);
  return { min: Math.min(...xs), max: Math.max(...xs) };
}

/** Moves a cluster so its leftmost person is at `minX`, keeping each person's offset within the cluster. */
function placeCluster<T extends LayoutNode>(cluster: T[], minX: number, offsets: number[]): void {
  cluster.forEach((n, idx) => { n.x = minX + offsets[idx]!; });
}
