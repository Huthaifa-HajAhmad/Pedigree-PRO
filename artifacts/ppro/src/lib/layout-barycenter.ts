import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { buildAdjacency } from "./layout-shared";
import type { EdgeSubset as LayoutEdge, LayoutNode } from "./layout-shared";
import { getTwinInfo } from "./layout-arrange-context";

type Adjacency = ReturnType<typeof buildAdjacency>;

/** Horizontal gaps used when packing one generation row. */
interface RowGaps {
  nodeGap: number;
  hSpacing: number;
  twinGapMono: number;
  twinGapDizygotic: number;
}

export function applyBarycenterHeuristic<T extends LayoutNode>(
  nodes: T[],
  edges: LayoutEdge[],
  genOf: Map<string, number>,
  adj: Adjacency,
  nodeGap: number,
  hSpacing: number,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8
): T[] {
  const genGroups = groupByGeneration(nodes, genOf);
  const sortedGens = [...genGroups.keys()].sort((a, b) => a - b);
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const gaps: RowGaps = { nodeGap, hSpacing, twinGapMono, twinGapDizygotic };

  for (let pass = 0; pass < 2; pass++) {
    const sweepOrder = pass % 2 === 0 ? sortedGens : [...sortedGens].reverse();

    for (const gen of sweepOrder) {
      const genNodes = genGroups.get(gen) ?? [];
      if (genNodes.length <= 1) continue;

      const hasPinnedInGen = genNodes.some(n => n.pinned);
      if (hasPinnedInGen) continue;

      reorderGeneration(genNodes, gen, genOf, adj, nodeMap, gaps);
    }
  }

  return nodes;
}

/** The people of each generation. People with no generation index go to generation 0. */
function groupByGeneration<T extends LayoutNode>(nodes: T[], genOf: Map<string, number>): Map<number, T[]> {
  const genGroups = new Map<number, T[]>();
  for (const n of nodes) {
    const gen = genOf.get(n.id) ?? 0;
    if (!genGroups.has(gen)) genGroups.set(gen, []);
    genGroups.get(gen)!.push(n);
  }
  return genGroups;
}

/** Reorders one generation: same-row blocks are sorted by the average position of their relatives, then packed left to right. */
function reorderGeneration<T extends LayoutNode>(genNodes: T[], gen: number, genOf: Map<string, number>,
  adj: Adjacency, nodeMap: Map<string, T>, gaps: RowGaps): void {
  genNodes.sort((a, b) => a.x - b.x);
  const components = findRowComponents(genNodes, gen, genOf, adj, nodeMap);
  const componentBarycenters = barycenterOfComponents(components, adj, nodeMap);

  const compInitialIndex = new Map<T[], number>();
  components.forEach((comp, idx) => {
    compInitialIndex.set(comp, idx);
  });

  const clusters = clusterBySiblingGroup(components, adj, compInitialIndex);
  const orderedComponents = orderClusters(clusters, componentBarycenters, compInitialIndex);
  packInOrder(genNodes, orderedComponents.flat(), adj, gaps);
}

/** Splits a generation into blocks of people who are linked by marriage or twinship. Each block is sorted by x. */
function findRowComponents<T extends LayoutNode>(genNodes: T[], gen: number, genOf: Map<string, number>,
  adj: Adjacency, nodeMap: Map<string, T>): T[][] {
  const components: T[][] = [];
  const visited = new Set<string>();

  for (const n of genNodes) {
    if (visited.has(n.id)) continue;

    const comp: T[] = [];
    const queue = [n];
    visited.add(n.id);
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head]!;
      head++;
      comp.push(curr);

      const partners = adj.couplesOf.get(curr.id) ?? [];
      const twins = adj.twinsOf.get(curr.id) ?? [];
      const neighbors = [...partners, ...twins];

      for (const neighId of neighbors) {
        if (!visited.has(neighId)) {
          const neighNode = nodeMap.get(neighId);
          if (neighNode && genOf.get(neighId) === gen) {
            visited.add(neighId);
            queue.push(neighNode);
          }
        }
      }
    }
    comp.sort((a, b) => a.x - b.x);
    components.push(comp);
  }
  return components;
}

/** The average x of the parents and children of each block. A block with no relatives uses its own average x. */
function barycenterOfComponents<T extends LayoutNode>(components: T[][], adj: Adjacency,
  nodeMap: Map<string, T>): Map<T[], number> {
  const componentBarycenters = new Map<T[], number>();

  for (const comp of components) {
    let sumX = 0;
    let count = 0;

    for (const node of comp) {
      const parents = adj.parentsOf.get(node.id) ?? [];
      const children = adj.childrenOf.get(node.id) ?? [];
      const neighbors = [...parents, ...children];

      for (const neighId of neighbors) {
        const neighNode = nodeMap.get(neighId);
        if (neighNode) {
          sumX += neighNode.x;
          count++;
        }
      }
    }

    const bary = count > 0 ? sumX / count : comp.reduce((sum, n) => sum + n.x, 0) / comp.length;
    componentBarycenters.set(comp, bary);
  }
  return componentBarycenters;
}

/** Groups blocks by their parents. A block with no parents gets its own cluster. */
function clusterBySiblingGroup<T extends LayoutNode>(components: T[][], adj: Adjacency,
  compInitialIndex: Map<T[], number>): Map<string, T[][]> {
  const clusters = new Map<string, T[][]>();
  let uniqueCounter = 0;
  components.forEach(comp => {
    const parentKey = siblingParentKey(comp, adj);
    const clusterKey = parentKey ? `siblings_${parentKey}` : `unique_${uniqueCounter++}_${compInitialIndex.get(comp)}`;
    if (!clusters.has(clusterKey)) {
      clusters.set(clusterKey, []);
    }
    clusters.get(clusterKey)!.push(comp);
  });
  return clusters;
}

/**
 * Returns the parent key shared by the block's siblings, or "" when no one in the block has parents.
 * Blocks with more than one person who has parents (cousin marriage) use the female one, else the lowest id.
 */
function siblingParentKey<T extends LayoutNode>(comp: T[], adj: Adjacency): string {
  const nodesWithParents = comp.filter(n => {
    const pIds = adj.parentsOf.get(n.id);
    return pIds && pIds.length > 0;
  });

  if (nodesWithParents.length === 1) {
    const pIds = adj.parentsOf.get(nodesWithParents[0]!.id)!;
    return [...pIds].sort().join("_");
  }
  if (nodesWithParents.length > 1) {
    // Cousin marriage: multiple nodes have parents.
    // Deterministically select one to anchor to their sibling group.
    // We prefer the female partner, falling back to ID sorting.
    const femaleNode = nodesWithParents.find(n => n.type === "female");
    const anchorNode = femaleNode ?? [...nodesWithParents].sort((a, b) => a.id.localeCompare(b.id))[0]!;
    const pIds = adj.parentsOf.get(anchorNode.id)!;
    return [...pIds].sort().join("_");
  }
  return "";
}

/** Sorts the blocks inside each cluster and the clusters themselves by barycenter, keeping input order for near ties. */
function orderClusters<T extends LayoutNode>(clusters: Map<string, T[][]>, componentBarycenters: Map<T[], number>,
  compInitialIndex: Map<T[], number>): T[][] {
  const clusterList = Array.from(clusters.values()).map((comps) => {
    comps.sort((a, b) => {
      const ba = componentBarycenters.get(a)!;
      const bb = componentBarycenters.get(b)!;
      if (Math.abs(ba - bb) < 0.1) {
        return compInitialIndex.get(a)! - compInitialIndex.get(b)!;
      }
      return ba - bb;
    });
    const sumBary = comps.reduce((sum, comp) => sum + componentBarycenters.get(comp)!, 0);
    const avgBary = sumBary / comps.length;
    return { comps, barycenter: avgBary, minInitialIndex: compInitialIndex.get(comps[0]!)! };
  });

  clusterList.sort((a, b) => {
    if (Math.abs(a.barycenter - b.barycenter) < 0.1) {
      return a.minInitialIndex - b.minInitialIndex;
    }
    return a.barycenter - b.barycenter;
  });

  return clusterList.flatMap(c => c.comps);
}

/** Sets x for the ordered people, starting at the leftmost x the generation had before the reorder. */
function packInOrder<T extends LayoutNode>(genNodes: T[], newNodesOrder: T[], adj: Adjacency, gaps: RowGaps): void {
  let currentX = genNodes.reduce((min, n) => Math.min(min, n.x), Infinity);

  for (let i = 0; i < newNodesOrder.length; i++) {
    const node = newNodesOrder[i]!;
    if (i > 0) {
      currentX += gapBetweenOrdered(node, newNodesOrder[i - 1]!, adj, gaps);
    }
    node.x = currentX;
  }
}

/** The horizontal step between two people next to each other in the new order: twins, then couples, then others. */
function gapBetweenOrdered(node: LayoutNode, prev: LayoutNode, adj: Adjacency, gaps: RowGaps): number {
  const twin1 = getTwinInfo(node.id, adj.twinGroupOf, adj.twinTypeOf);
  const twin2 = getTwinInfo(prev.id, adj.twinGroupOf, adj.twinTypeOf);
  const areTwins = twin1 && twin2 && twin1.group === twin2.group;
  if (areTwins) return twin1.type === "m" ? gaps.twinGapMono : gaps.twinGapDizygotic;

  const isCouple = (adj.couplesOf.get(node.id) ?? []).includes(prev.id);
  return isCouple ? gaps.nodeGap : gaps.hSpacing;
}
