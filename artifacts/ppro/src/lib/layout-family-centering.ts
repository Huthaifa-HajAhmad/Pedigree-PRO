import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { EPSILON, buildAdjacency, buildNodeMap, groupFamiliesByParents } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, FamilyGroup, LayoutNode } from "./layout-shared";
import { LayoutConflictError, PinnedBlockConflictError, checkedArea, countOutsideBounds, reportBoundsExceeded } from "./layout-bounds";
import type { DocumentBounds, LayoutConflict } from "./layout-bounds";
import { getRowTolerance, initialOrderByRow, rowKeyFunction, rowsWithinBudget, widensMovedRows } from "./layout-rows";
import { childRowsOf, isFamilyOnRow } from "./layout-families";
import { recenterParents } from "./layout-recenter-parents";
import { recenterAllChildren } from "./layout-recenter-children";
import { evenOutSiblingSpacing } from "./layout-sibling-spacing";
import { optimizeKinks } from "./layout-kinks";
import { resolveAllCollisions } from "./layout-collisions";
import { descendantsOf } from "./layout-subtree";

/** Everything the centering steps read. Built once per call. */
interface CenteringContext<T extends LayoutNode> {
  edges: EdgeSubset[];
  excludeIds?: Set<string>;
  nodeGap: number;
  genGrid: number;
  genIndexOf?: Map<string, number>;
  canvasWidth?: number;
  coupleSpacing: number;
  adj: AdjacencyMaps;
  coupleEdgeMap: Map<string, EdgeSubset>;
  descendantsMap: Map<string, Set<string>>;
  bounds: ReturnType<typeof checkedArea> | undefined;
  rowKeyOf: (node: LayoutNode) => number;
  /** Resolves collisions with this call's settings. */
  collide: (candidate: T[]) => T[];
  /** True when a candidate keeps every row within its budget and adds nobody outside the bounds. */
  keepsCentering: (candidate: T[]) => boolean;
}

export function recenterAllFamilies<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8,
  onConflict?: (conflict: LayoutConflict) => void,
  coupleSpacing = nodeGap,
  documentBounds?: DocumentBounds,
  adjacency?: AdjacencyMaps,
): T[] {
  const rowKeyOf = rowKeyFunction(genIndexOf, genGrid);
  const bounds = documentBounds && checkedArea(documentBounds, genGrid);
  const keepsCentering = centeringGuard(nodes, bounds, rowKeyOf, nodeGap);
  const currentNodes = nodes.map(n => ({ ...n }));
  const adj = adjacency ?? buildAdjacency(currentNodes, edges);
  const initialOrderMap = initialOrderByRow(currentNodes, rowKeyOf);
  const familyList = groupFamiliesByParents(adj.parentsOf);

  if (familyList.length === 0) {
    const packed = onConflict
      ? resolveAllCollisions(currentNodes, edges, excludeIds, nodeGap, genGrid, genIndexOf,
        canvasWidth, twinGapMono, twinGapDizygotic, undefined, onConflict, coupleSpacing, adj)
      : currentNodes;
    return reportBoundsExceeded(packed, bounds, rowKeyOf, onConflict);
  }

  const collide = (candidate: T[]) => resolveAllCollisions(candidate, edges, excludeIds, nodeGap, genGrid,
    genIndexOf, canvasWidth, twinGapMono, twinGapDizygotic, initialOrderMap, onConflict, coupleSpacing, adj);
  const ctx: CenteringContext<T> = {
    edges, excludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, coupleSpacing, adj,
    coupleEdgeMap: coupleEdgeMapOf(edges),
    descendantsMap: descendantsOf(adj),
    bounds, rowKeyOf, collide, keepsCentering,
  };
  const sortedRows = childRowsOf(familyList, buildNodeMap(currentNodes), rowKeyOf).sort((a, b) => b - a);
  const packedNodes = recenterUntilStable(currentNodes, familyList, sortedRows, ctx);
  return finishCentering(packedNodes, ctx, { twinGapMono, twinGapDizygotic, onConflict });
}

export function recenterAllFamiliesChecked<T extends LayoutNode>(
  nodes: T[], edges: EdgeSubset[], excludeIds?: Set<string>, nodeGap = NODE_GAP,
  genGrid = GEN_GRID, genIndexOf?: Map<string, number>, canvasWidth?: number,
  twinGapMono = NODE_SIZE * 0.55, twinGapDizygotic = NODE_SIZE * 0.8, coupleSpacing = nodeGap,
  documentBounds?: DocumentBounds, adjacency?: AdjacencyMaps,
): { ok: true; nodes: T[] } | LayoutConflict {
  try {
    const result = recenterAllFamilies(nodes, edges, excludeIds, nodeGap, genGrid, genIndexOf,
      canvasWidth, twinGapMono, twinGapDizygotic,
      conflict => { throw new LayoutConflictError(conflict); }, coupleSpacing, documentBounds, adjacency);
    return { ok: true, nodes: result };
  } catch (error) {
    if (error instanceof LayoutConflictError) return error.conflict;
    if (error instanceof PinnedBlockConflictError) return { ok: false, reason: "pinned_conflict", nodeIds: error.nodeIds };
    throw error;
  }
}

/**
 * Returns the test for a centering step. The step is kept only if it keeps every row within budget
 * and adds no one outside the bounds.
 */
function centeringGuard<T extends LayoutNode>(nodes: T[], bounds: ReturnType<typeof checkedArea> | undefined,
  rowKeyOf: (node: LayoutNode) => number, nodeGap: number): (candidate: T[]) => boolean {
  const outsideBefore = bounds ? countOutsideBounds(nodes, bounds) : 0;
  return candidate => rowsWithinBudget(nodes, candidate, rowKeyOf, nodeGap)
    && (!bounds || countOutsideBounds(candidate, bounds) <= outsideBefore);
}

/** Couple edges keyed by their two ids, in sorted order. */
function coupleEdgeMapOf(edges: EdgeSubset[]): Map<string, EdgeSubset> {
  const coupleEdgeMap = new Map<string, EdgeSubset>();
  for (const e of edges) {
    if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      const key = e.sourceId < e.targetId ? (e.sourceId + "|" + e.targetId) : (e.targetId + "|" + e.sourceId);
      coupleEdgeMap.set(key, e);
    }
  }
  return coupleEdgeMap;
}

/**
 * Repeats the row-by-row recentring until no row moves, a state repeats, or the safety limit is hit.
 * Returns the nodes after a final collision pass.
 */
function recenterUntilStable<T extends LayoutNode>(start: T[], familyList: FamilyGroup[], sortedRows: number[],
  ctx: CenteringContext<T>): T[] {
  let currentNodes = start;
  const tol = getRowTolerance(currentNodes, ctx.genGrid);
  const history = new Set<string>();
  const sortedNodeIds = currentNodes.map(n => n.id).sort();
  let changed = true;
  let safety = 0;
  const safetyLimit = Math.max(15, Math.ceil(Math.sqrt(start.length) * 3));
  while (changed && safety++ < safetyLimit) {
    changed = false;
    const prevXs = currentNodes.map(n => n.x);

    // T2.4: Oscillation / limit cycle check using string-based state hash in O(N)
    const nodeMap = buildNodeMap(currentNodes);
    const stateHash = stateHashOf(sortedNodeIds, nodeMap);
    if (history.has(stateHash)) {
      break;
    }
    history.add(stateHash);

    let anyParentRowResolved = false;
    for (const rowY of sortedRows) {
      const row = centerFamiliesOnRow(rowY, currentNodes, nodeMap, familyList, tol, ctx);
      currentNodes = row.nodes;
      if (row.moved) anyParentRowResolved = true;
    }

    if (anyParentRowResolved) {
      currentNodes = ctx.collide(currentNodes);
    }

    const maxDelta = currentNodes.reduce((max, n, i) => Math.max(max, Math.abs(n.x - prevXs[i]!)), 0);
    if (maxDelta > 0.1) {
      changed = true;
    }
  }

  // Always resolve collisions one final time to guarantee no horizontal overlaps
  return ctx.collide(currentNodes);
}

/** A fingerprint of every person's x on the EPSILON grid. Equal fingerprints mean the layout is repeating. */
function stateHashOf<T extends LayoutNode>(sortedNodeIds: string[], nodeMap: Map<string, T>): string {
  return sortedNodeIds
    .map(id => {
      const n = nodeMap.get(id)!;
      return n.id + ":" + Math.round(n.x / EPSILON);
    })
    .join("|");
}

/**
 * Recentres the parents of every family whose first child sits on `rowY`. Each move is kept only if
 * it does not widen a moved row or push anyone outside the bounds. Returns the nodes and whether any family moved.
 */
function centerFamiliesOnRow<T extends LayoutNode>(rowY: number, currentNodes: T[], nodeMap: Map<string, T>,
  familyList: FamilyGroup[], tol: number, ctx: CenteringContext<T>): { nodes: T[]; moved: boolean } {
  const rowFamilies = familyList.filter(f => isFamilyOnRow(f, rowY, nodeMap, tol, ctx.genIndexOf));
  const rowExcludeIds = excludeAtOrBelowRow(rowY, currentNodes, ctx.excludeIds, ctx.genIndexOf);

  let nodes = currentNodes;
  let moved = false;
  for (const f of rowFamilies) {
    const nextNodes = recenterParents(nodes, ctx.edges, f.parentIds, f.childIds, rowExcludeIds, ctx.nodeGap,
      ctx.genGrid, ctx.genIndexOf, ctx.canvasWidth, ctx.coupleEdgeMap, ctx.descendantsMap, ctx.adj, ctx.coupleSpacing);
    const addsOutside = !!ctx.bounds
      && countOutsideBounds(nextNodes, ctx.bounds) > countOutsideBounds(nodes, ctx.bounds);
    if (nextNodes !== nodes && !widensMovedRows(nodes, nextNodes, ctx.rowKeyOf) && !addsOutside) {
      nodes = nextNodes;
      moved = true;
    }
  }
  return { nodes, moved };
}

/** The caller's exclusions plus everyone on `rowY` or below, so a row's parents never move the rows under them. */
function excludeAtOrBelowRow(rowY: number, currentNodes: LayoutNode[], excludeIds: Set<string> | undefined,
  genIndexOf: Map<string, number> | undefined): Set<string> {
  const belowIds = currentNodes.filter(n => {
    if (genIndexOf) {
      const nodeGen = genIndexOf.get(n.id) ?? 0;
      return nodeGen >= rowY;
    }
    return n.y >= rowY;
  }).map(n => n.id);
  return new Set([...(excludeIds ?? []), ...belowIds]);
}

/**
 * The last steps: even out sibling spacing, centre children under parents, straighten kinks,
 * resolve collisions, and keep the packed result if the final one breaks a budget.
 */
function finishCentering<T extends LayoutNode>(packedNodes: T[], ctx: CenteringContext<T>, opts: {
  twinGapMono: number;
  twinGapDizygotic: number;
  onConflict?: (conflict: LayoutConflict) => void;
}): T[] {
  const { edges, excludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, coupleSpacing, adj } = ctx;
  const { twinGapMono, twinGapDizygotic, onConflict } = opts;
  let currentNodes = packedNodes;

  // Even out sibling spacing for inner siblings BEFORE centering children,
  // so that any parent shifts from spacing (e.g. II:5 moving right) are
  // already in place when recenterAllChildren calculates the parent midpoint.
  currentNodes = evenOutSiblingSpacing(currentNodes, edges, excludeIds, nodeGap, genGrid, genIndexOf, twinGapMono, twinGapDizygotic, adj);

  // Always run the bottom-up child centering pass so that children stay centred under
  // their parents even when those parents were never moved by the top-down loop
  // (e.g. Gen-III parents that are anchored via p0HasParents/p1HasParents and therefore
  // left unchanged by recenterParents, causing Gen-IV siblings to remain off-centre).
  // recenterAllChildren guards against NaN-infected inputs at its own entry point.
  // Keep each centering step only if no row grows past its budget.
  const centeredChildren = recenterAllChildren(currentNodes, edges, excludeIds, nodeGap, genGrid, genIndexOf,
    canvasWidth, onConflict, coupleSpacing, adj, twinGapMono, twinGapDizygotic);
  if (ctx.keepsCentering(centeredChildren)) currentNodes = centeredChildren;

  // Run the post-pass optimizer to straighten any remaining kinks in parent-child lines
  const optimized = optimizeKinks(currentNodes, edges, excludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, adj);
  if (ctx.keepsCentering(optimized)) currentNodes = optimized;

  const finalNodes = ctx.collide(currentNodes);
  const chosen = ctx.keepsCentering(finalNodes) ? finalNodes : packedNodes;
  return reportBoundsExceeded(chosen, ctx.bounds, ctx.rowKeyOf, onConflict);
}
