import { LayoutNode, EdgeSubset, buildAdjacency } from "./layout-shared";

export interface CrossingMinimizationResult<T extends LayoutNode> {
  nodes: T[];
  didSwap: boolean;
}

interface IndexedEdge<T extends LayoutNode> {
  sourceId: string;
  targetId: string;
  source: T;
  target: T;
  minY: number;
  maxY: number;
}

function lineSegmentsCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => {
    return (ry - py) * (qx - px) > (qy - py) * (rx - px);
  };
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function segmentsCrossFast<T extends LayoutNode>(s1: IndexedEdge<T>, s2: IndexedEdge<T>): boolean {
  const ax = s1.source.x;
  const ay = s1.source.y;
  const bx = s1.target.x;
  const by = s1.target.y;
  const cx = s2.source.x;
  const cy = s2.source.y;
  const dx = s2.target.x;
  const dy = s2.target.y;

  if ((ax === cx && ay === cy) || (ax === dx && ay === dy) || (bx === cx && by === cy) || (bx === dx && by === dy)) {
    return false;
  }

  // Strictly disjoint bounding boxes cannot cross (fast AABB rejection preserves exact ccw semantics).
  const s1MinX = ax < bx ? ax : bx;
  const s1MaxX = ax > bx ? ax : bx;
  const s2MinX = cx < dx ? cx : dx;
  const s2MaxX = cx > dx ? cx : dx;
  if (s1MaxX < s2MinX || s2MaxX < s1MinX) return false;
  if (s1.maxY < s2.minY || s2.maxY < s1.minY) return false;

  return lineSegmentsCross(ax, ay, bx, by, cx, cy, dx, dy);
}

/**
 * Minimizes edge crossings per generation via adjacent cluster swaps and returns both
 * the updated node positions and whether any cluster swap actually occurred.
 */
export function minimizeCrossingsWithMeta<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  genIndexOf?: Map<string, number>,
  excludeIds?: Set<string>,
  maxSweeps = 15,
): CrossingMinimizationResult<T> {
  if (!genIndexOf) return { nodes, didSwap: false };

  const adj = buildAdjacency(nodes, edges);
  const result = nodes.map((n) => ({ ...n }));
  const resultNodeMap = new Map(result.map((n) => [n.id, n]));
  const activeExclude = excludeIds ?? new Set<string>();

  // Pre-resolve valid edges against mutable cloned node objects (C1: build once at entry).
  // Node Y coordinates are invariant during crossing minimization, so edge [minY, maxY] is static.
  const indexedEdges: IndexedEdge<T>[] = [];
  const incidentByNode = new Map<string, number[]>();
  for (const e of edges) {
    const s = resultNodeMap.get(e.sourceId);
    const t = resultNodeMap.get(e.targetId);
    if (!s || !t) continue;
    const idx = indexedEdges.length;
    indexedEdges.push({
      sourceId: e.sourceId,
      targetId: e.targetId,
      source: s,
      target: t,
      minY: s.y < t.y ? s.y : t.y,
      maxY: s.y > t.y ? s.y : t.y,
    });
    let sList = incidentByNode.get(e.sourceId);
    if (!sList) {
      sList = [];
      incidentByNode.set(e.sourceId, sList);
    }
    sList.push(idx);
    if (e.targetId !== e.sourceId) {
      let tList = incidentByNode.get(e.targetId);
      if (!tList) {
        tList = [];
        incidentByNode.set(e.targetId, tList);
      }
      tList.push(idx);
    }
  }

  // Reusable marker buffers to avoid Set/segment allocations in inner swap loop.
  const dynamicMark = new Int32Array(indexedEdges.length);
  let dynamicStamp = 0;
  const dynamicEdgeIndices: number[] = [];

  const countDynamicCrossings = (c1: T[], c2: T[], bandEdgeIndices: number[]): number => {
    dynamicStamp++;
    const stamp = dynamicStamp;
    dynamicEdgeIndices.length = 0;

    for (let k = 0; k < c1.length; k++) {
      const inc = incidentByNode.get(c1[k]!.id);
      if (!inc) continue;
      for (let m = 0; m < inc.length; m++) {
        const edgeIdx = inc[m]!;
        if (dynamicMark[edgeIdx] !== stamp) {
          dynamicMark[edgeIdx] = stamp;
          dynamicEdgeIndices.push(edgeIdx);
        }
      }
    }
    for (let k = 0; k < c2.length; k++) {
      const inc = incidentByNode.get(c2[k]!.id);
      if (!inc) continue;
      for (let m = 0; m < inc.length; m++) {
        const edgeIdx = inc[m]!;
        if (dynamicMark[edgeIdx] !== stamp) {
          dynamicMark[edgeIdx] = stamp;
          dynamicEdgeIndices.push(edgeIdx);
        }
      }
    }

    const dynCount = dynamicEdgeIndices.length;
    if (dynCount === 0) return 0;

    let crossings = 0;
    // 1. Dynamic segments vs static segments whose Y-span overlaps this generation band
    for (let a = 0; a < dynCount; a++) {
      const s1 = indexedEdges[dynamicEdgeIndices[a]!]!;
      for (let b = 0; b < bandEdgeIndices.length; b++) {
        const s2Idx = bandEdgeIndices[b]!;
        if (dynamicMark[s2Idx] === stamp) continue;
        if (segmentsCrossFast(s1, indexedEdges[s2Idx]!)) {
          crossings++;
        }
      }
    }

    // 2. Dynamic segments vs other dynamic segments
    for (let a = 0; a < dynCount; a++) {
      const s1 = indexedEdges[dynamicEdgeIndices[a]!]!;
      for (let b = a + 1; b < dynCount; b++) {
        if (segmentsCrossFast(s1, indexedEdges[dynamicEdgeIndices[b]!]!)) {
          crossings++;
        }
      }
    }

    return crossings;
  };

  // Group nodes by generation
  const genGroups = new Map<number, T[]>();
  for (const n of nodes) {
    const gen = genIndexOf.get(n.id);
    if (gen !== undefined) {
      let group = genGroups.get(gen);
      if (!group) {
        group = [];
        genGroups.set(gen, group);
      }
      group.push(n);
    }
  }

  let didSwap = false;

  for (const [gen, genNodes] of genGroups.entries()) {
    if (genNodes.length <= 1) continue;

    // Precompute generation Y-envelope of incident edges so only overlapping edges are tested
    let bandMinY = Infinity;
    let bandMaxY = -Infinity;
    for (const gn of genNodes) {
      const inc = incidentByNode.get(gn.id);
      if (!inc) continue;
      for (let m = 0; m < inc.length; m++) {
        const edge = indexedEdges[inc[m]!]!;
        if (edge.minY < bandMinY) bandMinY = edge.minY;
        if (edge.maxY > bandMaxY) bandMaxY = edge.maxY;
      }
    }
    if (bandMinY > bandMaxY) continue;

    const bandEdgeIndices: number[] = [];
    for (let idx = 0; idx < indexedEdges.length; idx++) {
      const edge = indexedEdges[idx]!;
      if (edge.maxY >= bandMinY && edge.minY <= bandMaxY) {
        bandEdgeIndices.push(idx);
      }
    }
    if (bandEdgeIndices.length <= 1) continue;

    // Group into contiguous clusters (couples and twins)
    const visited = new Set<string>();
    const clusters: T[][] = [];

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

        for (let k = 0; k < partners.length; k++) {
          const neighId = partners[k]!;
          if (!visited.has(neighId) && resultNodeMap.has(neighId) && genIndexOf.get(neighId) === gen) {
            visited.add(neighId);
            queue.push(neighId);
          }
        }
        for (let k = 0; k < twins.length; k++) {
          const neighId = twins[k]!;
          if (!visited.has(neighId) && resultNodeMap.has(neighId) && genIndexOf.get(neighId) === gen) {
            visited.add(neighId);
            queue.push(neighId);
          }
        }
      }
      clusters.push(cluster);
    }

    if (clusters.length <= 1) continue;

    let changed = true;
    let sweeps = 0;
    while (changed && sweeps < maxSweeps) {
      changed = false;
      sweeps++;

      for (let i = 0; i < clusters.length - 1; i++) {
        const c1 = clusters[i]!;
        const c2 = clusters[i + 1]!;

        const hasPinned =
          c1.some((n) => n.pinned || activeExclude.has(n.id)) || c2.some((n) => n.pinned || activeExclude.has(n.id));
        if (hasPinned) continue;

        const initialCrossings = countDynamicCrossings(c1, c2, bandEdgeIndices);
        // Zero crossings cannot be reduced below 0 — skip trial mutation + second scan
        if (initialCrossings === 0) continue;

        let minX1 = Infinity;
        let maxX1 = -Infinity;
        for (let k = 0; k < c1.length; k++) {
          const x = c1[k]!.x;
          if (x < minX1) minX1 = x;
          if (x > maxX1) maxX1 = x;
        }
        let minX2 = Infinity;
        let maxX2 = -Infinity;
        for (let k = 0; k < c2.length; k++) {
          const x = c2[k]!.x;
          if (x < minX2) minX2 = x;
          if (x > maxX2) maxX2 = x;
        }

        const c1Offsets = c1.map((n) => n.x - minX1);
        const c2Offsets = c2.map((n) => n.x - minX2);

        const totalWidth2 = maxX2 - minX2;
        const gap = minX2 - maxX1;

        const newMinX2 = minX1;
        const newMinX1 = minX1 + totalWidth2 + gap;

        for (let idx = 0; idx < c1.length; idx++) {
          c1[idx]!.x = newMinX1 + c1Offsets[idx]!;
        }
        for (let idx = 0; idx < c2.length; idx++) {
          c2[idx]!.x = newMinX2 + c2Offsets[idx]!;
        }

        const swappedCrossings = countDynamicCrossings(c1, c2, bandEdgeIndices);

        if (swappedCrossings < initialCrossings) {
          clusters[i] = c2;
          clusters[i + 1] = c1;
          changed = true;
          didSwap = true;
        } else {
          // Restore exact prior X coordinates (identical floating-point values)
          for (let idx = 0; idx < c1.length; idx++) {
            c1[idx]!.x = minX1 + c1Offsets[idx]!;
          }
          for (let idx = 0; idx < c2.length; idx++) {
            c2[idx]!.x = minX2 + c2Offsets[idx]!;
          }
        }
      }
    }
  }

  return { nodes: result, didSwap };
}

export function minimizeCrossings<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  genIndexOf?: Map<string, number>,
  excludeIds?: Set<string>,
  maxSweeps = 15,
): T[] {
  return minimizeCrossingsWithMeta(nodes, edges, genIndexOf, excludeIds, maxSweeps).nodes;
}
