import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { EPSILON, buildAdjacency, buildNodeMap } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { getRowTolerance } from "./layout-rows";
import { anchoredSubtree } from "./layout-subtree";
import { parentTargetsOf } from "./layout-parent-targets";
import type { ParentTargetEnv } from "./layout-parent-targets";

// ── Parent recentering ─────────────────────────────────────────────────────

/** Everything the shift passes read and write, built once per call. */
interface ShiftPassContext<T extends LayoutNode> {
  currentNodes: T[];
  currentNodesMap: Map<string, T>;
  /** People the passes must never move: pinned, excluded, or in the child subtrees. */
  allExclude: Set<string>;
  parentIdSet: Set<string>;
  adj: AdjacencyMaps;
  descendantsMap?: Map<string, Set<string>>;
  nodeGap: number;
  genGrid: number;
  canvasWidth?: number;
  coupleSpacing: number;
}

/**
 * Try to center parents above the midpoint of their children.
 * Returns the shifted nodes if safe, or the original nodes if shifting
 * would cause new collisions.
 */
export function recenterParents<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  parentIds: string[],
  childIds: string[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  coupleEdgeMap?: Map<string, EdgeSubset>,
  descendantsMap?: Map<string, Set<string>>,
  adjacency?: AdjacencyMaps,
  coupleSpacing = nodeGap,
): T[] {
  const nodeMap = buildNodeMap(nodes);
  const parents = parentIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  const children = childIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);

  if (parents.length === 0 || children.length === 0) return nodes;

  const adj = adjacency ?? buildAdjacency(nodes, edges);
  const tolerance = getRowTolerance(nodes, genGrid);

  // N1: Validate parents share the same generation index / Y row
  if (!parentsShareRow(parents, genIndexOf, tolerance)) return nodes;

  const hasPinnedOrExcluded = isPinnedOrExcludedParentage(parents, edges, excludeIds, nodeMap);

  const childCenter = children.reduce((sum, c) => sum + c.x, 0) / children.length;
  const parentCenter = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;

  const shift = childCenter - parentCenter;

  // Compute ideal target positions for each parent
  const targetEnv: ParentTargetEnv = { edges, excludeIds, coupleEdgeMap, adj, nodeMap, nodeGap };
  const parentTargets = parentTargetsOf(parents, childCenter, parentCenter, targetEnv);

  if (Math.abs(shift) < 1) return nodes; // Already centered

  const row = parentRowOf(nodes, parents, genIndexOf, tolerance);
  const currentNodes = nodes.map(n => ({ ...n }));
  const currentNodesMap = buildNodeMap(currentNodes);
  const allExclude = buildAllExclude(currentNodes, excludeIds, childIds, adj, descendantsMap);
  const ctx: ShiftPassContext<T> = {
    currentNodes, currentNodesMap, allExclude, parentIdSet: new Set(parentIds), adj, descendantsMap, nodeGap,
    genGrid, canvasWidth, coupleSpacing,
  };
  return shiftParentRow(nodes, ctx, parents, parentTargets, row, hasPinnedOrExcluded);
}

/** Moves the parents to their targets, makes room on their row, and keeps the couple and the canvas in bounds. */
function shiftParentRow<T extends LayoutNode>(nodes: T[], ctx: ShiftPassContext<T>, parents: T[],
  parentTargets: Map<string, number>, row: ParentRow<T>, hasPinnedOrExcluded: boolean): T[] {
  moveParentsToTargets(parents, parentTargets, ctx);
  // Rightward push for nodes to the right of the parents, then leftward push for nodes to their left.
  pushRightOfParents(row.rowNodes, row.maxParentIdx, ctx);
  pushLeftOfParents(row.rowNodes, row.minParentIdx, ctx);

  keepRowOnCanvas(ctx.currentNodes, row.isOnParentRow, ctx.allExclude, ctx.genGrid);
  if (ctx.canvasWidth !== undefined) {
    clampRowToCanvasWidth(ctx.currentNodes, row.isOnParentRow, ctx.allExclude, ctx.canvasWidth, ctx.genGrid);
  }

  // T3.0d: finalize couples to canonical nodeGap in a post-pass when anchorMarriedIn stretched them
  if (parents.length === 2 && !hasPinnedOrExcluded) {
    finalizeCouple(parents[0]!, parents[1]!, ctx.currentNodesMap, ctx.allExclude, ctx.coupleSpacing);
  }
  return keepIfMoved(nodes, ctx.currentNodes);
}

/** The people on the parents' row (sorted left to right), the parents' positions in it, and a test for the row. */
interface ParentRow<T extends LayoutNode> {
  isOnParentRow: (n: LayoutNode) => boolean;
  rowNodes: T[];
  minParentIdx: number;
  maxParentIdx: number;
}

function parentRowOf<T extends LayoutNode>(nodes: T[], parents: T[], genIndexOf: Map<string, number> | undefined,
  tolerance: number): ParentRow<T> {
  const parentY = parents[0]!.y;
  const parentGen = genIndexOf?.get(parents[0]!.id);
  const isOnParentRow = (n: LayoutNode) => parentGen !== undefined && genIndexOf
    ? genIndexOf.get(n.id) === parentGen
    : Math.abs(n.y - parentY) < tolerance;
  const rowNodes = nodes.filter(isOnParentRow);
  rowNodes.sort((a, b) => a.x - b.x);

  const parentIndices = parents.map(p => rowNodes.findIndex(rn => rn.id === p.id)).sort((a, b) => a - b);
  return {
    isOnParentRow,
    rowNodes,
    minParentIdx: parentIndices[0]!,
    maxParentIdx: parentIndices[parentIndices.length - 1]!,
  };
}

/** Returns the shifted people when any x moved, otherwise the original array. */
function keepIfMoved<T extends LayoutNode>(nodes: T[], currentNodes: T[]): T[] {
  const anyShifted = currentNodes.some((cn, idx) => Math.abs(cn.x - nodes[idx]!.x) > EPSILON);
  return anyShifted ? currentNodes : nodes;
}

/** True when every parent is on the same generation row (or, without a row index, the same y within the tolerance). */
function parentsShareRow(parents: LayoutNode[], genIndexOf: Map<string, number> | undefined, tolerance: number): boolean {
  const firstParentGen = genIndexOf?.get(parents[0]!.id);
  const firstParentY = parents[0]!.y;
  for (let i = 1; i < parents.length; i++) {
    const p = parents[i]!;
    if (genIndexOf) {
      if (genIndexOf.get(p.id) !== firstParentGen) return false;
    } else if (Math.abs(p.y - firstParentY) > tolerance) {
      return false;
    }
  }
  return true;
}

/** True when a parent is pinned or excluded, or when a parent's own parent is, or when both parents of a couple have such a parent. */
function isPinnedOrExcludedParentage(parents: LayoutNode[], edges: EdgeSubset[], excludeIds: Set<string> | undefined,
  nodeMap: Map<string, LayoutNode>): boolean {
  const hasPinnedOrExcludedParent = (p: LayoutNode) => edges.some(e => e.type === "parent-child" && e.targetId === p.id
    && (excludeIds?.has(e.sourceId) || nodeMap.get(e.sourceId)?.pinned));
  const hasAncestorPinnedOrExcluded = parents.some(hasPinnedOrExcludedParent);
  const bothHaveParentsInExclude = parents.length === 2 && parents.every(hasPinnedOrExcludedParent);
  return parents.some(p => p.pinned || excludeIds?.has(p.id)) || hasAncestorPinnedOrExcluded || bothHaveParentsInExclude;
}

/** The people the passes must not move: the caller's exclusions, pinned people, and each child's anchored subtree. */
function buildAllExclude<T extends LayoutNode>(currentNodes: T[], excludeIds: Set<string> | undefined, childIds: string[],
  adj: AdjacencyMaps, descendantsMap: Map<string, Set<string>> | undefined): Set<string> {
  const allExclude = new Set(excludeIds ?? []);
  for (const node of currentNodes) if (node.pinned) allExclude.add(node.id);
  for (const childId of childIds) {
    for (const id of anchoredSubtree(childId, adj, descendantsMap)) {
      allExclude.add(id);
    }
  }
  return allExclude;
}

/** Moves each parent to its target x and carries its anchored subtree along. */
function moveParentsToTargets<T extends LayoutNode>(parents: T[], parentTargets: Map<string, number>,
  ctx: ShiftPassContext<T>): void {
  for (const p of parents) {
    const tx = parentTargets.get(p.id)!;
    const nodeInCurrent = ctx.currentNodesMap.get(p.id);
    if (!nodeInCurrent) continue;
    const s = tx - nodeInCurrent.x;
    if (Math.abs(s) < EPSILON) continue;

    shiftSubtreeMembers(anchoredSubtree(p.id, ctx.adj, ctx.descendantsMap), s, p.id, ctx);
  }
}

/**
 * Adds `delta` to every member of `subtree` that may move. The other parent of a couple is skipped
 * unless it is `anchorId`, so a parent is only moved by its own shift.
 */
function shiftSubtreeMembers<T extends LayoutNode>(subtree: Set<string>, delta: number, anchorId: string,
  ctx: ShiftPassContext<T>): void {
  for (const n of ctx.currentNodes) {
    if (ctx.allExclude.has(n.id)) continue;
    if (ctx.parentIdSet.has(n.id) && n.id !== anchorId) continue;
    if (subtree.has(n.id)) {
      n.x += delta;
    }
  }
}

/** Pushes each person right of the parents apart from the one before them, so no two neighbours are closer than a gap. */
function pushRightOfParents<T extends LayoutNode>(rowNodes: T[], maxParentIdx: number, ctx: ShiftPassContext<T>): void {
  for (let i = maxParentIdx; i < rowNodes.length - 1; i++) {
    const currId = rowNodes[i]!.id;
    const nextId = rowNodes[i + 1]!.id;
    const currNode = ctx.currentNodesMap.get(currId)!;
    const nextNode = ctx.currentNodesMap.get(nextId)!;

    if (nextNode.x < currNode.x + ctx.nodeGap - EPSILON) {
      const push = (currNode.x + ctx.nodeGap) - nextNode.x;
      shiftSubtreeMembers(anchoredSubtree(nextId, ctx.adj, ctx.descendantsMap), push, nextId, ctx);
    }
  }
}

/** Pushes each person left of the parents apart from the one after them, mirroring pushRightOfParents. */
function pushLeftOfParents<T extends LayoutNode>(rowNodes: T[], minParentIdx: number, ctx: ShiftPassContext<T>): void {
  for (let i = minParentIdx; i > 0; i--) {
    const currId = rowNodes[i]!.id;
    const prevId = rowNodes[i - 1]!.id;
    const currNode = ctx.currentNodesMap.get(currId)!;
    const prevNode = ctx.currentNodesMap.get(prevId)!;

    if (prevNode.x > currNode.x - ctx.nodeGap + EPSILON) {
      const push = (currNode.x - ctx.nodeGap) - prevNode.x;
      shiftSubtreeMembers(anchoredSubtree(prevId, ctx.adj, ctx.descendantsMap), push, prevId, ctx);
    }
  }
}

/** If the row starts left of the grid edge, shifts every movable person in the whole layout right by the difference. */
function keepRowOnCanvas(currentNodes: LayoutNode[], isOnParentRow: (n: LayoutNode) => boolean,
  allExclude: Set<string>, genGrid: number): void {
  const minX = currentNodes.filter(isOnParentRow).reduce((min, n) => Math.min(min, n.x), Infinity);
  if (minX < genGrid) {
    const adjust = genGrid - minX;
    for (const n of currentNodes) {
      if (!n.pinned && !allExclude.has(n.id)) {
        n.x += adjust;
      }
    }
  }
}

/** Keeps the parent row's people at or left of the canvas width, minus one grid step. */
function clampRowToCanvasWidth(currentNodes: LayoutNode[], isOnParentRow: (n: LayoutNode) => boolean,
  allExclude: Set<string>, canvasWidth: number, genGrid: number): void {
  for (const n of currentNodes) {
    if (n.pinned || allExclude.has(n.id)) continue;
    if (isOnParentRow(n)) {
      n.x = Math.min(n.x, canvasWidth - genGrid);
    }
  }
}

/**
 * Brings a couple back to the couple spacing when the recentering stretched it. A pinned or excluded
 * partner stays put, and the other partner moves. When neither is fixed, the pair is re-centred on its midpoint.
 */
function finalizeCouple(p1: LayoutNode, p2: LayoutNode, currentNodesMap: Map<string, LayoutNode>,
  allExclude: Set<string>, coupleSpacing: number): void {
  const node1 = currentNodesMap.get(p1.id);
  const node2 = currentNodesMap.get(p2.id);
  if (!node1 || !node2) return;
  const dist = Math.abs(node1.x - node2.x);
  const stretched = Math.abs(dist - coupleSpacing) > 0.1;
  if (!stretched) return;

  const p1Excluded = allExclude.has(p1.id) || Boolean(p1.pinned);
  const p2Excluded = allExclude.has(p2.id) || Boolean(p2.pinned);
  placeCouplePartners(node1, node2, p1Excluded, p2Excluded, coupleSpacing);
}

/**
 * Sets the two partners `coupleSpacing` apart. The fixed partner (pinned or excluded) stays where it is and the
 * other one moves. When neither is fixed, both move symmetrically around their midpoint.
 */
function placeCouplePartners(node1: LayoutNode, node2: LayoutNode, p1Excluded: boolean, p2Excluded: boolean,
  coupleSpacing: number): void {
  const mid = (node1.x + node2.x) / 2;
  if (p1Excluded && !p2Excluded) {
    const dir = node2.x > node1.x ? 1 : -1;
    node2.x = node1.x + dir * coupleSpacing;
  } else if (p2Excluded && !p1Excluded) {
    const dir = node1.x > node2.x ? 1 : -1;
    node1.x = node2.x + dir * coupleSpacing;
  } else if (!p1Excluded && !p2Excluded) {
    const dir = node2.x > node1.x ? 1 : -1;
    node1.x = mid - (dir * coupleSpacing) / 2;
    node2.x = mid + (dir * coupleSpacing) / 2;
  }
}
