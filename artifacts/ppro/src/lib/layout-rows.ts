import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { EPSILON } from "./layout-shared";
import type { AdjacencyMaps, LayoutNode } from "./layout-shared";

/** Nodes within this vertical distance are on the "same row" */
export const ROW_TOLERANCE = GEN_GRID / 2; // 60px — correct for 120px generation grid

/**
 * Helper to compute Y tolerance dynamically based on generation Ys.
 */
export function getRowTolerance(nodes: LayoutNode[], genGrid = GEN_GRID): number {
  const uniqueYs = Array.from(new Set(nodes.map(n => n.y))).sort((a, b) => a - b);
  if (uniqueYs.length === 0) return genGrid / 2;
  const allMultiples = uniqueYs.every(y => Math.round(y) % genGrid === 0);
  if (allMultiples) return genGrid / 2;
  
  let minDelta = Infinity;
  for (let i = 1; i < uniqueYs.length; i++) {
    const delta = uniqueYs[i]! - uniqueYs[i - 1]!;
    if (delta >= 20 && delta < minDelta) {
      minDelta = delta;
    }
  }
  return minDelta !== Infinity ? minDelta / 2 : genGrid / 2;
}

// ── Row-based collision detection ──────────────────────────────────────────

export interface Collision<T extends LayoutNode = LayoutNode> {
  leftNode: T;
  rightNode: T;
  overlap: number; // positive = overlapping by this many px
}

/**
 * Detect horizontal collisions between nodes on the same generation row.
 * Uses a sweep-line approach: sort nodes by X, then check adjacent pairs for overlap.
 */
export function detectRowCollisions<T extends LayoutNode>(
  nodes: T[],
  rowY: number,
  minGap: number = NODE_GAP,
  tolerance?: number,
  genIndexOf?: Map<string, number>,
  adj?: AdjacencyMaps,
  twinGapMono: number = NODE_SIZE * 0.55,
  twinGapDizygotic: number = NODE_SIZE * 0.8,
): Collision<T>[] {
  const rowNodes = peopleOnRow(nodes, rowY, tolerance, genIndexOf);
  if (rowNodes.length < 2) return [];

  rowNodes.sort((a, b) => a.x - b.x);

  const collisions: Collision<T>[] = [];
  for (let i = 1; i < rowNodes.length; i++) {
    const left = rowNodes[i - 1]!;
    const right = rowNodes[i]!;
    const gap = right.x - left.x;
    const currentMinGap = adjacentMinGap(left, right, minGap, adj, twinGapMono, twinGapDizygotic);

    if (gap < currentMinGap - EPSILON) {
      collisions.push({
        leftNode: left,
        rightNode: right,
        overlap: currentMinGap - gap,
      });
    }
  }

  return collisions;
}

/** The people on one row: by generation index when given, otherwise by y within the tolerance. */
function peopleOnRow<T extends LayoutNode>(nodes: T[], rowY: number, tolerance?: number,
  genIndexOf?: Map<string, number>): T[] {
  if (genIndexOf) return nodes.filter(n => genIndexOf.get(n.id) === rowY);
  const tol = tolerance ?? getRowTolerance(nodes);
  return nodes.filter(n => Math.abs(n.y - rowY) < tol);
}

/** The gap two neighbours must keep: the twin gap when they are twins, else the plain minimum gap. */
function adjacentMinGap(left: LayoutNode, right: LayoutNode, minGap: number, adj: AdjacencyMaps | undefined,
  twinGapMono: number, twinGapDizygotic: number): number {
  if (!adj) return minGap;
  const twins = adj.twinsOf.get(left.id);
  if (!twins || !twins.includes(right.id)) return minGap;
  return adj.twinTypeOf.get(left.id) === "m" ? twinGapMono : twinGapDizygotic;
}

/** Width of each row, keyed by the row key. */
function rowSpans(nodes: LayoutNode[], rowKeyOf: (node: LayoutNode) => number): Map<number, number> {
  const bounds = new Map<number, { min: number; max: number }>();
  for (const node of nodes) {
    const key = rowKeyOf(node);
    const bound = bounds.get(key);
    if (bound) {
      bound.min = Math.min(bound.min, node.x);
      bound.max = Math.max(bound.max, node.x);
    } else {
      bounds.set(key, { min: node.x, max: node.x });
    }
  }
  const spans = new Map<number, number>();
  for (const [key, bound] of bounds) spans.set(key, bound.max - bound.min);
  return spans;
}

/** True when a proposed family move makes a row it moved wider. Rows it did not move are not checked. */
export function widensMovedRows(before: LayoutNode[], after: LayoutNode[], rowKeyOf: (node: LayoutNode) => number): boolean {
  const movedRows = new Set<number>();
  for (let i = 0; i < before.length; i++) {
    if (after[i]!.x !== before[i]!.x) movedRows.add(rowKeyOf(before[i]!));
  }
  const oldSpans = rowSpans(before, rowKeyOf);
  const newSpans = rowSpans(after, rowKeyOf);
  for (const row of movedRows) {
    if ((newSpans.get(row) ?? 0) > (oldSpans.get(row) ?? 0) + EPSILON) return true;
  }
  return false;
}

/**
 * Rollback guard for a centering pass. A row may be as wide as its input or as
 * wide as one gap per person in it, whichever is larger. Centering can widen a
 * small row by a gap, but a blow-up is far larger than that.
 */
export function rowsWithinBudget(before: LayoutNode[], after: LayoutNode[],
  rowKeyOf: (node: LayoutNode) => number, nodeGap: number): boolean {
  const inputSpans = rowSpans(before, rowKeyOf);
  const outputSpans = rowSpans(after, rowKeyOf);
  const counts = new Map<number, number>();
  for (const node of before) {
    const key = rowKeyOf(node);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const [row, span] of outputSpans) {
    const budget = Math.max(inputSpans.get(row) ?? 0, (counts.get(row) ?? 0) * nodeGap);
    if (span > budget + EPSILON) return false;
  }
  return true;
}

/** The row key of a person: its generation index when given, otherwise its y snapped to the generation grid. */
export function rowKeyFunction(genIndexOf: Map<string, number> | undefined, genGrid: number): (node: LayoutNode) => number {
  return (node: LayoutNode) => genIndexOf ? (genIndexOf.get(node.id) ?? 0) : Math.round(node.y / genGrid) * genGrid;
}

/** The people on each row, sorted left to right, as id lists. Used to keep the row order after shifts. */
export function initialOrderByRow<T extends LayoutNode>(nodes: T[], rowKeyOf: (node: LayoutNode) => number): Map<number, string[]> {
  const initialOrderMap = new Map<number, string[]>();
  const initialRowMap = new Map<number, T[]>();
  for (const node of nodes) {
    const rowKey = rowKeyOf(node);
    if (!initialRowMap.has(rowKey)) initialRowMap.set(rowKey, []);
    initialRowMap.get(rowKey)!.push(node);
  }
  for (const [rowKey, rowNodes] of initialRowMap) {
    rowNodes.sort((a, b) => a.x - b.x);
    initialOrderMap.set(rowKey, rowNodes.map(n => n.id));
  }
  return initialOrderMap;
}
