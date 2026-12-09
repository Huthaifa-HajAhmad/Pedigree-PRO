import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { EPSILON, isFixedNode } from "./layout-shared";
import type { LayoutNode } from "./layout-shared";


export class PinnedBlockConflictError extends Error {
  constructor(message?: string, readonly nodeIds: string[] = []) {
    super(message ?? "Could not place nodes without moving pinned nodes.");
    this.name = "PinnedBlockConflictError";
    Object.setPrototypeOf(this, PinnedBlockConflictError.prototype);
  }
}

/**
 * The usable area for person positions, in px. Positions are person centers.
 * Only the right and bottom edges are set here. The left and top edges are the
 * generation grid (genGrid) of each layout call.
 */
export interface DocumentBounds {
  maxX: number;
  maxY: number;
}

/** The area one layout call checks. Its left and top edges are that call's generation grid. */
interface CheckedArea {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** Why a layout could not be placed. Pinned people are never moved to make room. */
export type LayoutConflict =
  | { ok: false; reason: "pinned_conflict"; nodeIds: string[] }
  | { ok: false; reason: "document_bounds_exceeded"; nodeIds: string[] };

/** Stops a layout pass early so the checked wrapper around it can return the conflict. */
export class LayoutConflictError extends Error {
  constructor(readonly conflict: LayoutConflict) {
    super(conflict.reason);
    this.name = "LayoutConflictError";
    Object.setPrototypeOf(this, LayoutConflictError.prototype);
  }
}

/** True when a person's center is outside the document bounds. A small tolerance absorbs float error. */
function isOutsideBounds(node: LayoutNode, bounds: CheckedArea): boolean {
  return node.x < bounds.minX - EPSILON || node.x > bounds.maxX + EPSILON
    || node.y < bounds.minY - EPSILON || node.y > bounds.maxY + EPSILON;
}

export function countOutsideBounds(nodes: LayoutNode[], bounds: CheckedArea): number {
  return nodes.filter(node => isOutsideBounds(node, bounds)).length;
}

/**
 * The area one layout call checks. A canvas can override the grid, so the left and top edges
 * are this call's grid. The layout never moves an unpinned person left of that grid, and
 * moves unpinned people above the top edge down onto it.
 */
export function checkedArea(bounds: DocumentBounds, genGrid: number): CheckedArea {
  return { minX: genGrid, minY: genGrid, maxX: bounds.maxX, maxY: bounds.maxY };
}

/**
 * Names everyone in each row that has a person past the right or bottom edge, since naming the
 * whole row shows which row does not fit. A person above the top edge is named alone, because
 * the layout never moves a pinned or excluded person.
 */
export function findBoundsViolations(nodes: LayoutNode[], bounds: CheckedArea,
  rowKeyOf: (node: LayoutNode) => number): string[] {
  const aboveTop = (node: LayoutNode) => node.y < bounds.minY - EPSILON;
  const badRows = new Set<number>();
  for (const node of nodes) {
    if (!aboveTop(node) && isOutsideBounds(node, bounds)) badRows.add(rowKeyOf(node));
  }
  return nodes.filter(node => badRows.has(rowKeyOf(node)) || aboveTop(node)).map(node => node.id);
}

/**
 * Reports people outside the bounds through onConflict, like the other conflicts.
 * Returns the nodes as they are.
 */
export function reportBoundsExceeded<T extends LayoutNode>(nodes: T[], bounds: CheckedArea | undefined,
  rowKeyOf: (node: LayoutNode) => number, onConflict?: (conflict: LayoutConflict) => void): T[] {
  if (!bounds) return nodes;
  const nodeIds = findBoundsViolations(nodes, bounds, rowKeyOf);
  if (nodeIds.length > 0) onConflict?.({ ok: false, reason: "document_bounds_exceeded", nodeIds });
  return nodes;
}

/**
 * Moves unpinned people right so the leftmost one sits at the grid floor.
 * Pinned people never move. Returns false when that move would put an unpinned
 * person within one gap of a pinned person in the same row, so the caller can
 * report a pinned conflict. A person who is excluded but not pinned (such as one being dragged)
 * blocks the move without a conflict, as before.
 */
export function liftUnpinnedToFloor<T extends LayoutNode>(nodes: T[], fixedIds: Set<string>, genGrid: number,
  rowKeyOf: (node: LayoutNode) => number): boolean {
  let minX = Infinity;
  for (const n of nodes) {
    if (!isFixedNode(n, fixedIds)) minX = Math.min(minX, n.x);
  }
  if (minX >= genGrid) return true;
  if (nodes.some(n => fixedIds.has(n.id) && !n.pinned)) return true;
  const adjust = genGrid - minX;
  if (wouldCrowdPinnedPerson(nodes, adjust, rowKeyOf)) return false;
  for (const n of nodes) {
    if (!n.pinned) n.x += adjust;
  }
  return true;
}

/** True when moving the unpinned people by `adjust` would put one within one gap of a pinned person in the same row. */
function wouldCrowdPinnedPerson(nodes: LayoutNode[], adjust: number, rowKeyOf: (node: LayoutNode) => number): boolean {
  for (const pin of nodes.filter(n => n.pinned)) {
    for (const n of nodes) {
      if (n.pinned || rowKeyOf(n) !== rowKeyOf(pin)) continue;
      if (Math.abs(n.x + adjust - pin.x) < NODE_GAP - EPSILON) return true;
    }
  }
  return false;
}
