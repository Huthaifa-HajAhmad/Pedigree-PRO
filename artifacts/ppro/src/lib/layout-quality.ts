import { buildAdjacency, buildNodeMap, DEFAULT_LAYOUT_CONFIG, EPSILON } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutConfig, LayoutNode } from "./layout-shared";

export interface LayoutQuality {
  collisionCount: number;
  totalEdgeLength: number;
  centeringDeviation: number;
}

/**
 * Evaluates the visual quality of a pedigree layout.
 */
export function evaluateLayoutQuality(
  nodes: LayoutNode[],
  edges: EdgeSubset[],
  config: LayoutConfig = DEFAULT_LAYOUT_CONFIG
): LayoutQuality {
  const nodeMap = buildNodeMap(nodes);
  const adj = buildAdjacency(nodes, edges);

  return {
    collisionCount: countRowCollisions(nodes, adj, config),
    totalEdgeLength: sumEdgeLengths(edges, nodeMap),
    centeringDeviation: averageCenteringDeviation(nodes, adj, nodeMap),
  };
}

/** Counts neighbours on the same row that are closer than their minimum gap. Rows are grouped by y, snapped to rowTolerance. */
function countRowCollisions(nodes: LayoutNode[], adj: AdjacencyMaps, config: LayoutConfig): number {
  const rowMap = new Map<number, LayoutNode[]>();
  for (const n of nodes) {
    const rY = Math.round(n.y / config.rowTolerance) * config.rowTolerance;
    if (!rowMap.has(rY)) rowMap.set(rY, []);
    rowMap.get(rY)!.push(n);
  }

  let collisionCount = 0;
  for (const [, rowNodes] of rowMap) {
    rowNodes.sort((a, b) => a.x - b.x);
    for (let i = 0; i < rowNodes.length - 1; i++) {
      const n1 = rowNodes[i]!;
      const n2 = rowNodes[i + 1]!;
      const isTwin = adj.twinsOf.get(n1.id)?.includes(n2.id);
      const minGap = isTwin
        ? (adj.twinTypeOf.get(n1.id) === "m" ? config.twinGapMono : config.twinGapDizygotic)
        : config.nodeGap;
      if (n2.x - n1.x < minGap - EPSILON) {
        collisionCount++;
      }
    }
  }
  return collisionCount;
}

/** The sum of the horizontal distances across every edge whose two ends are both present. */
function sumEdgeLengths(edges: EdgeSubset[], nodeMap: Map<string, LayoutNode>): number {
  let totalEdgeLength = 0;
  for (const e of edges) {
    const n1 = nodeMap.get(e.sourceId);
    const n2 = nodeMap.get(e.targetId);
    if (!n1 || !n2) continue;
    totalEdgeLength += Math.abs(n1.x - n2.x);
  }
  return totalEdgeLength;
}

/** The average distance between a child and the midpoint of its two parents. Children with one parent are not counted. */
function averageCenteringDeviation(nodes: LayoutNode[], adj: AdjacencyMaps, nodeMap: Map<string, LayoutNode>): number {
  let totalCenteringDeviation = 0;
  let childWithTwoParentsCount = 0;
  for (const child of nodes) {
    const parents = adj.parentsOf.get(child.id) ?? [];
    if (parents.length === 2) {
      const p1 = nodeMap.get(parents[0]!);
      const p2 = nodeMap.get(parents[1]!);
      if (p1 && p2) {
        const midpoint = (p1.x + p2.x) / 2;
        totalCenteringDeviation += Math.abs(child.x - midpoint);
        childWithTwoParentsCount++;
      }
    }
  }
  return childWithTwoParentsCount > 0 ? totalCenteringDeviation / childWithTwoParentsCount : 0;
}
