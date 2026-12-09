import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { buildAdjacency, buildNodeMap, isFixedNode } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import type { LayoutConflict } from "./layout-bounds";
import { getRowTolerance, initialOrderByRow, rowKeyFunction } from "./layout-rows";
import { childRowsOf, familiesOf, isFamilyOnRow } from "./layout-families";
import type { Family } from "./layout-families";
import { anchoredSubtree, descendantsOf } from "./layout-subtree";
import { resolveAllCollisions } from "./layout-collisions";

/**
 * People who may move with these children: their subtrees, minus anyone fixed
 * (pinned or excluded) and minus the spouses of fixed people, so couples stay together.
 */
function collectMovableSubtree<T extends LayoutNode>(roots: T[], adj: AdjacencyMaps,
  nodeMap: Map<string, T>, fixedIds: Set<string>): Set<string> {
  const movable = new Set<string>();
  for (const root of roots) {
    for (const id of anchoredSubtree(root.id, adj, descendantsOf(adj))) movable.add(id);
  }
  const fixed = [...movable].filter(id => isFixedNode(nodeMap.get(id)!, fixedIds));
  for (const id of fixed) {
    movable.delete(id);
    for (const spouseId of adj.couplesOf.get(id) ?? []) movable.delete(spouseId);
  }
  return movable;
}

/**
 * Global bottom-up pass: recenters all parents over their children.
 * Ripples from the lowest generation up to the highest.
 */
export function recenterAllChildren<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  onConflict?: (conflict: LayoutConflict) => void,
  coupleSpacing = nodeGap,
  adjacency?: AdjacencyMaps,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8,
): T[] {
  // Guard: if any node has NaN/Infinite coordinates (e.g. corrupted IndexedDB state),
  // bail out immediately so we don't propagate invalid values further.
  if (nodes.some(n => !isFinite(n.x) || !isFinite(n.y))) return nodes;

  const fixedIds = excludeIds ?? new Set<string>();

  const currentNodes = [...nodes.map(n => ({ ...n }))];
  const adj = adjacency ?? buildAdjacency(currentNodes, edges);
  const nodeMap = buildNodeMap(currentNodes);
  const rowKeyOf = rowKeyFunction(genIndexOf, genGrid);
  const initialOrderMap = initialOrderByRow(currentNodes, rowKeyOf);

  const familyList = familiesOf(adj);
  // Sort child rows top-down (ascending Y or generation)
  const sortedRows = childRowsOf(familyList, nodeMap, rowKeyOf).sort((a, b) => a - b);

  // T2.5: hoist getRowTolerance to top of function
  const tol = getRowTolerance(currentNodes, genGrid);
  const anyShifted = recenterChildRows(sortedRows, familyList, nodeMap, fixedIds, adj, tol, genIndexOf);

  // T2.3: Defer resolveAllCollisions to a single trailing call after all rows shift
  if (anyShifted) {
    return resolveAllCollisions(currentNodes, edges, excludeIds, nodeGap, genGrid, genIndexOf, canvasWidth,
      twinGapMono, twinGapDizygotic, initialOrderMap, onConflict, coupleSpacing, adj);
  }

  return currentNodes;
}

/** Recenters the children of every family, one row at a time from the top. Returns true when anyone moved. */
function recenterChildRows<T extends LayoutNode>(sortedRows: number[], familyList: Family[], nodeMap: Map<string, T>,
  fixedIds: Set<string>, adj: AdjacencyMaps, tol: number, genIndexOf?: Map<string, number>): boolean {
  let anyShifted = false;
  for (const rowY of sortedRows) {
    const rowFamilies = familyList.filter(f => isFamilyOnRow(f, rowY, nodeMap, tol, genIndexOf));
    for (const f of rowFamilies) {
      const moved = recenterFamilyChildren(f, nodeMap, fixedIds, adj);
      if (moved) anyShifted = true;
    }
  }
  return anyShifted;
}

/**
 * Moves one family's children (and their subtrees) so that the children sit over the parents' midpoint.
 * Returns true when anyone moved.
 */
function recenterFamilyChildren<T extends LayoutNode>(f: Family, nodeMap: Map<string, T>, fixedIds: Set<string>,
  adj: AdjacencyMaps): boolean {
  const parents = f.parentIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  const children = f.childIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  if (parents.length === 0 || children.length === 0) return false;

  // Only movable children set the centre. Fixed children (pinned or excluded) stay put.
  const movableChildren = children.filter(c => !isFixedNode(c, fixedIds));
  if (movableChildren.length === 0) return false;

  // Calculate parent midpoint using mean of all effective parents
  const parentMidpoint = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;

  // Calculate current centre of the movable children
  const childrenCenter = movableChildren.reduce((sum, c) => sum + c.x, 0) / movableChildren.length;

  const shift = parentMidpoint - childrenCenter;
  if (Math.abs(shift) < 0.1) return false;

  // We shift the children and their subtrees.
  const rawShiftNodes = collectMovableSubtree(movableChildren, adj, nodeMap, fixedIds);
  const shiftNodes = withCompleteParents(rawShiftNodes, f.parentIds, adj);

  for (const id of shiftNodes) nodeMap.get(id)!.x += shift;
  return shiftNodes.size > 0;
}

/**
 * Parent-completeness filter: iterative fixpoint propagation.
 * A node is included only if ALL its parents are in the set or are the current family's own parents
 * (so the direct children always qualify). This stops, for example, a grandchild from being dragged
 * when only one of its two parents is being re-centred in this pass.
 */
function withCompleteParents(rawShiftNodes: Set<string>, familyParentIds: string[], adj: AdjacencyMaps): Set<string> {
  const familyParentSet = new Set(familyParentIds);
  const shiftNodes = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of rawShiftNodes) {
      if (shiftNodes.has(id)) continue;
      const nodeParents = adj.parentsOf.get(id) ?? [];
      const allParentsOk = nodeParents.every(
        pid => familyParentSet.has(pid) || shiftNodes.has(pid)
      );
      if (allParentsOk) {
        shiftNodes.add(id);
        changed = true;
      }
    }
  }
  return shiftNodes;
}
