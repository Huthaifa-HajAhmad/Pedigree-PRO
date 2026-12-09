import type { ArrangeContext } from "./layout-arrange-context";
import { DEFAULT_LEFT_MARGIN, getTwinInfo } from "./layout-arrange-context";
import type { LayoutNode } from "./layout-shared";
import { collectSubtree } from "./layout-subtree";
import { detectRowCollisions } from "./layout-rows";
import { orderNodesForGen } from "./layout-arrange-order";

type SiblingGroup = { ids: string[]; centerX: number; key?: string; subtreeWidth?: number };
type RowMap = Map<number, { id: string; x: number }[]>;

/** Lists one generation's groups from left to right, with their centres and subtree widths. */
export function buildSiblingGroups(groupsMap: Map<string, string[]>, groupCenterX: Map<string, number>,
  groupWidths: Map<string, number>, effectiveCenterX: number): SiblingGroup[] {
  const sibGroups: { ids: string[]; centerX: number; key?: string; subtreeWidth?: number }[] = [];
  for (const [key, ids] of groupsMap) {
    const subtreeWidth = groupWidths.get(key);
    sibGroups.push({ ids, centerX: groupCenterX.get(key) ?? effectiveCenterX, key, subtreeWidth });
  }

  // Sort groups by centerX for left-to-right placement
  sibGroups.sort((a, b) => a.centerX - b.centerX);
  return sibGroups;
}

/** Width of an ordered row: the spacing between each pair of neighbours. */
function orderedRowSpan(ctx: ArrangeContext, ordered: string[]): number {
  const { couplesOf, twinGroupOf, twinTypeOf } = ctx.adj;
  const { twinGapMono, twinGapDizygotic, coupleSpacing, hSpacing } = ctx;
  let totalWidth = 0;
  for (let i = 1; i < ordered.length; i++) {
    const curr = ordered[i];
    const prev = ordered[i - 1];
    if (!curr || !prev) continue;
    const isCouple = (couplesOf.get(curr) ?? []).includes(prev);
    const twin1 = getTwinInfo(curr, twinGroupOf, twinTypeOf);
    const twin2 = getTwinInfo(prev, twinGroupOf, twinTypeOf);
    const areTwins = twin1 && twin2 && twin1.group === twin2.group;

    if (areTwins) {
      totalWidth += twin1.type === "m" ? twinGapMono : twinGapDizygotic;
    } else if (isCouple) {
      totalWidth += coupleSpacing;
    } else {
      totalWidth += hSpacing;
    }
  }
  return totalWidth;
}

/** People not in the shift set, grouped by row and sorted by x. */
function rowsOutside(knownPos: Map<string, { x: number; y: number }>, shiftSet: Set<string>): RowMap {
  const rowMap = new Map<number, { id: string; x: number }[]>();
  for (const [otherId, otherPos] of knownPos.entries()) {
    if (shiftSet.has(otherId)) continue;
    const yKey = Math.round(otherPos.y);
    if (!rowMap.has(yKey)) {
      rowMap.set(yKey, []);
    }
    rowMap.get(yKey)!.push({ id: otherId, x: otherPos.x });
  }
  for (const row of rowMap.values()) {
    row.sort((a, b) => a.x - b.x);
  }
  return rowMap;
}

/** Largest left shift that keeps every affected row clear of its neighbours and the left margin. */
function maxLeftShiftWithinRows(ctx: ArrangeContext, shiftSet: Set<string>, rowMap: RowMap, shortfall: number): number {
  const { knownPos, nodeGap } = ctx;
  let maxPossibleLeftShift = shortfall;
  
  for (const id of shiftSet) {
    const pos = knownPos.get(id);
    if (!pos) continue;
    
    const limitX = pos.x - maxPossibleLeftShift;
    if (limitX < DEFAULT_LEFT_MARGIN) {
      maxPossibleLeftShift = pos.x - DEFAULT_LEFT_MARGIN;
    }
    
    const yKey = Math.round(pos.y);
    const rowNodes = rowMap.get(yKey) ?? [];
    
    // Binary search for closest left node
    let closestLeftNode: { id: string; x: number } | null = null;
    let low = 0;
    let high = rowNodes.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (rowNodes[mid]!.x < pos.x) {
        closestLeftNode = rowNodes[mid]!;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    
    if (closestLeftNode) {
      const minAllowedX = closestLeftNode.x + nodeGap;
      if (pos.x - maxPossibleLeftShift < minAllowedX) {
        maxPossibleLeftShift = pos.x - minAllowedX;
      }
    }
  }
  
  if (maxPossibleLeftShift < 0) maxPossibleLeftShift = 0;
  return maxPossibleLeftShift;
}

/** Shifts the group before by `shift` when no row then collides. Returns the shift kept, or 0. */
function applyLeftShiftIfClear(ctx: ArrangeContext, shiftSet: Set<string>, shift: number): number {
  const { knownPos, nodeMap, adj, nodeGap } = ctx;
  if (shift > 0) {
    // Temporarily apply the shift
    const originalPositions = new Map<string, { x: number; y: number }>();
    for (const id of shiftSet) {
      const pos = knownPos.get(id);
      if (pos) {
        originalPositions.set(id, pos);
        knownPos.set(id, { ...pos, x: pos.x - shift });
      }
    }

    // Build touched Y list
    const touchedYs = new Set<number>();
    for (const id of shiftSet) {
      const pos = knownPos.get(id);
      if (pos) {
        touchedYs.add(pos.y);
      }
    }

    // Validate with detectRowCollisions on all touched rows
    let hasCollision = false;
    const allNodesList: LayoutNode[] = Array.from(knownPos.entries()).map(([id, pos]) => ({
      id,
      x: pos.x,
      y: pos.y,
      type: nodeMap.get(id)?.type ?? "male",
    }));

    for (const touchedY of touchedYs) {
      const collisions = detectRowCollisions(allNodesList, touchedY, nodeGap, undefined, undefined, adj);
      if (collisions.length > 0) {
        hasCollision = true;
        break;
      }
    }
    if (hasCollision) {
      // Revert shift
      for (const [id, originalPos] of originalPositions) {
        knownPos.set(id, originalPos);
      }
      return 0;
    }
    return shift;
  }
  return 0;
}

/** Makes room for the next group by shifting the group before it left. Returns the shift kept. */
function shiftPreviousGroupLeft(ctx: ArrangeContext, prevGroupNodeIds: string[], shortfall: number): number {
  const shiftSet = new Set<string>();
  for (const id of prevGroupNodeIds) {
    const subtree = collectSubtree(id, ctx.adj, undefined, { anchorMarriedIn: true });
    for (const sId of subtree) {
      shiftSet.add(sId);
    }
  }
  const rowMap = rowsOutside(ctx.knownPos, shiftSet);
  const shift = maxLeftShiftWithinRows(ctx, shiftSet, rowMap, shortfall);
  return applyLeftShiftIfClear(ctx, shiftSet, shift);
}

/** Puts an ordered row of people on the line y from startX. Returns the x after the last person. */
function placeOrderedRow(ctx: ArrangeContext, ordered: string[], startX: number, y: number): number {
  const { knownPos } = ctx;
  let x = startX;
  for (let i = 0; i < ordered.length; i++) {
    const curr = ordered[i];
    if (!curr) continue;
    const prev = i > 0 ? ordered[i - 1] : undefined;
    if (prev) {
      x += gapBetweenNeighbours(curr, prev, ctx);
    }
    knownPos.set(curr, { x, y });
  }
  return x;
}

/** The horizontal step between two people who sit next to each other: twins, then couples, then others. */
function gapBetweenNeighbours(curr: string, prev: string, ctx: ArrangeContext): number {
  const { couplesOf, twinGroupOf, twinTypeOf } = ctx.adj;
  const { twinGapMono, twinGapDizygotic, coupleSpacing, hSpacing } = ctx;
  const isCouple = (couplesOf.get(curr) ?? []).includes(prev);
  const twin1 = getTwinInfo(curr, twinGroupOf, twinTypeOf);
  const twin2 = getTwinInfo(prev, twinGroupOf, twinTypeOf);
  const areTwins = twin1 && twin2 && twin1.group === twin2.group;

  if (areTwins) return twin1.type === "m" ? twinGapMono : twinGapDizygotic;
  if (isCouple) return coupleSpacing;
  return hSpacing;
}

/** Places the groups of one generation from left to right, moving the previous group left when they overlap. */
export function placeGroupsInGeneration(ctx: ArrangeContext, sibGroups: SiblingGroup[], gen: number, y: number): void {
  const { couplesOf, childrenOf, parentsOf, twinGroupOf, twinTypeOf } = ctx.adj;
  const { knownPos, nodeMap, coupleEdgeMap, effectiveCenterX, nodeGap, groupGap } = ctx;
  let nextAvailableX = -Infinity;
  let prevGroupNodeIds: string[] | undefined = undefined;
  for (const group of sibGroups) {
    const ordered = orderNodesForGen(group.ids, couplesOf, childrenOf, parentsOf, knownPos, nodeMap,
      coupleEdgeMap, effectiveCenterX, twinGroupOf, twinTypeOf);
    const totalWidth = orderedRowSpan(ctx, ordered);
    const idealStartX = group.centerX - totalWidth / 2;
    const shortfall = nextAvailableX - idealStartX;
    if (shortfall > 0 && prevGroupNodeIds && prevGroupNodeIds.length > 0) {
      const shifted = shiftPreviousGroupLeft(ctx, prevGroupNodeIds, shortfall);
      if (shifted > 0) nextAvailableX -= shifted;
    }
    const startX = Math.max(idealStartX, nextAvailableX);
    const x = placeOrderedRow(ctx, ordered, startX, y);
    if (gen === 0 && group.key?.startsWith("founder_gp_") && group.subtreeWidth !== undefined) {
      const placedCenter = startX + totalWidth / 2;
      nextAvailableX = placedCenter + group.subtreeWidth / 2 + nodeGap;
    } else {
      nextAvailableX = x + groupGap;
    }
    prevGroupNodeIds = ordered;
  }
}
