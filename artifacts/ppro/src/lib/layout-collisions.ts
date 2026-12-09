import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { liftMovableToTop } from "./layout-top-edge";
import { EPSILON, buildAdjacency, buildNodeMap, isFixedNode, sanitizeNodes } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { PinnedBlockConflictError, checkedArea, findBoundsViolations, liftUnpinnedToFloor } from "./layout-bounds";
import type { DocumentBounds, LayoutConflict } from "./layout-bounds";
import { getCoupleGaps } from "./layout-couple-gaps";
import { getRowTolerance, rowKeyFunction } from "./layout-rows";
import { descendantsOf } from "./layout-subtree";
import { solveRow } from "./layout-row-solver";
import type { RowSolveContext } from "./layout-row-solver";

// ── Unified collision resolution ───────────────────────────────────────────

/**
 * Top-level collision resolver. Detects all collisions across all generation
 * rows and resolves them using family-aware, bidirectional shifting.
 *
 * @param nodes      Current node array
 * @param edges      Current edge array
 * @param excludeIds Node IDs that should not be shifted (e.g. the newly placed node)
 * @returns          New node array with resolved positions
 */
export function resolveAllCollisionsChecked<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8,
  initialOrderMap?: Map<number, string[]>,
  coupleSpacing = nodeGap,
  documentBounds?: DocumentBounds,
  adjacency?: AdjacencyMaps,
): { ok: true; nodes: T[] } | LayoutConflict {
  let currentNodes = [...sanitizeNodes(nodes, nodeGap, genGrid).map(n => ({ ...n }))]; // deep clone positions
  const pinnedIds = new Set(excludeIds ?? []);
  // With a document size, unpinned people above the top grid line move down onto it before rows are built.
  if (documentBounds) currentNodes = liftMovableToTop(currentNodes, node => isFixedNode(node, pinnedIds), genGrid);
  const adj = adjacency ?? buildAdjacency(currentNodes, edges);
  const nodeMap = buildNodeMap(currentNodes);
  const rowKeyOf = rowKeyFunction(genIndexOf, genGrid);
  const initialCoupleGaps = getCoupleGaps(currentNodes, edges, adj, pinnedIds, coupleSpacing, rowKeyOf);
  const tolerance = getRowTolerance(currentNodes, genGrid);
  const rowMap = groupByRowKey(currentNodes, rowKeyOf);
  const sortedRows = [...rowMap.keys()].sort((a, b) => a - b);
  const ctx: RowSolveContext<T> = {
    adj, nodeMap, pinnedIds, genIndexOf, tolerance, nodeGap, coupleSpacing, twinGapMono, twinGapDizygotic,
    initialCoupleGaps, initialOrderMap, descendantsMap: descendantsOf(adj),
  };

  const conflict = sweepUnlessPinnedConflict(currentNodes, sortedRows, rowMap, ctx);
  if (conflict) return conflict;
  return finishResolution(currentNodes, pinnedIds, rowKeyOf, genIndexOf, genGrid, documentBounds);
}

/** Runs the row sweeps. Returns a pinned-conflict result if a fixed block cannot be placed, otherwise nothing. */
function sweepUnlessPinnedConflict<T extends LayoutNode>(currentNodes: T[], sortedRows: number[],
  rowMap: Map<number, T[]>, ctx: RowSolveContext<T>): LayoutConflict | undefined {
  try {
    sweepRowsUntilStable(currentNodes, sortedRows, rowMap, ctx);
    return undefined;
  } catch (err) {
    if (err instanceof PinnedBlockConflictError) {
      return { ok: false, reason: "pinned_conflict", nodeIds: err.nodeIds };
    }
    throw err;
  }
}

/** The people of each row, keyed by row key, in input order. */
function groupByRowKey<T extends LayoutNode>(nodes: T[], rowKeyOf: (node: LayoutNode) => number): Map<number, T[]> {
  const rowMap = new Map<number, T[]>();
  for (const node of nodes) {
    const rowKey = rowKeyOf(node);
    if (!rowMap.has(rowKey)) rowMap.set(rowKey, []);
    rowMap.get(rowKey)!.push(node);
  }
  return rowMap;
}

/**
 * After the sweeps: moves unpinned people up to the floor, rounds positions to the grid, and checks the document bounds.
 * A pinned conflict or a person left outside the bounds is reported, not fixed.
 */
function finishResolution<T extends LayoutNode>(currentNodes: T[], pinnedIds: Set<string>,
  rowKeyOf: (node: LayoutNode) => number, genIndexOf: Map<string, number> | undefined, genGrid: number,
  documentBounds: DocumentBounds | undefined): { ok: true; nodes: T[] } | LayoutConflict {
  if (!liftUnpinnedToFloor(currentNodes, pinnedIds, genGrid, rowKeyOf)) {
    const pinned = currentNodes.filter(n => n.pinned).map(n => n.id);
    return { ok: false, reason: "pinned_conflict", nodeIds: pinned };
  }

  const result = snapToGrid(currentNodes, pinnedIds, genIndexOf, genGrid);
  // Checked after the final snap, so it tests the positions the caller receives. Nothing is moved to make people fit.
  const outside = documentBounds ? findBoundsViolations(result, checkedArea(documentBounds, genGrid), rowKeyOf) : [];
  if (outside.length > 0) return { ok: false, reason: "document_bounds_exceeded", nodeIds: outside };
  return { ok: true, nodes: result };
}

/** A string of every x, rounded to the EPSILON grid. Two equal strings mean the row positions did not change. */
function positionSignature<T extends LayoutNode>(nodes: T[]): string {
  return nodes.map(n => Math.round(n.x / EPSILON)).join(",");
}

/**
 * Repeats top-to-bottom row sweeps to handle constraints & propagation.
 * A sweep reads only current positions, so a sweep that changes nothing means
 * later sweeps would change nothing either. A repeated position signature means
 * the sweeps are cycling. The N×4 cap is a last-resort bound.
 */
function sweepRowsUntilStable<T extends LayoutNode>(currentNodes: T[], sortedRows: number[],
  rowMap: Map<number, T[]>, ctx: RowSolveContext<T>): void {
  const sweepLimit = currentNodes.length * 4;
  const seenSignatures = new Set<string>([positionSignature(currentNodes)]);
  for (let sweep = 0; sweep < sweepLimit; sweep++) {
    for (const rowY of sortedRows) {
      const rowNodes = rowMap.get(rowY) ?? [];
      if (rowNodes.length <= 1) continue;
      solveRow(rowNodes, rowY, ctx);
    }
    // Stop at a fixed point (the signature is unchanged) or on a cycle (a signature seen before).
    const signature = positionSignature(currentNodes);
    if (seenSignatures.has(signature)) break;
    seenSignatures.add(signature);
  }
}

/**
 * Rounds each moved person's x to the EPSILON grid (and y to the generation grid when there is no row index).
 * Pinned and excluded people are returned as they are.
 */
function snapToGrid<T extends LayoutNode>(currentNodes: T[], pinnedIds: Set<string>,
  genIndexOf: Map<string, number> | undefined, genGrid: number): T[] {
  return currentNodes.map(n => {
    if (pinnedIds.has(n.id) || n.pinned) return n;
    const snappedX = Math.round(n.x / EPSILON) * EPSILON;
    const snappedY = genIndexOf ? n.y : Math.round(n.y / genGrid) * genGrid;
    return {
      ...n,
      x: snappedX,
      y: snappedY,
    };
  });
}

export function resolveAllCollisions<T extends LayoutNode>(
  nodes: T[], edges: EdgeSubset[], excludeIds?: Set<string>, nodeGap = NODE_GAP,
  genGrid = GEN_GRID, genIndexOf?: Map<string, number>, canvasWidth?: number,
  twinGapMono = NODE_SIZE * 0.55, twinGapDizygotic = NODE_SIZE * 0.8,
  initialOrderMap?: Map<number, string[]>,
  onConflict?: (conflict: LayoutConflict) => void,
  coupleSpacing = nodeGap,
  adjacency?: AdjacencyMaps,
): T[] {
  const result = resolveAllCollisionsChecked(nodes, edges, excludeIds, nodeGap, genGrid,
    genIndexOf, canvasWidth, twinGapMono, twinGapDizygotic, initialOrderMap, coupleSpacing, undefined, adjacency);
  if (!result.ok) {
    onConflict?.(result);
    return nodes;
  }
  return result.nodes;
}
