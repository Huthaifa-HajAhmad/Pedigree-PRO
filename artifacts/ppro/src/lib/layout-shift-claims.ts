import { EPSILON } from "./layout-shared";
import type { AdjacencyMaps, LayoutNode } from "./layout-shared";
import { collectSubtree } from "./layout-subtree";

/** Members of a subtree that stay in place: pinned people, plus their spouses inside the subtree. */
function fixedSubtreeMembers<T extends LayoutNode>(subtree: Set<string>, nodeMap: Map<string, T>,
  pinnedIds: Set<string>, adj: AdjacencyMaps): Set<string> {
  const fixed = new Set<string>();
  const queue: string[] = [];
  for (const id of subtree) {
    const node = nodeMap.get(id);
    if (pinnedIds.has(id) || node?.pinned) {
      fixed.add(id);
      queue.push(id);
    }
  }
  // Spouses of a fixed person stay too, so the couple is not torn apart.
  for (let head = 0; head < queue.length; head++) {
    for (const spouseId of adj.couplesOf.get(queue[head]!) ?? []) {
      if (subtree.has(spouseId) && !fixed.has(spouseId)) {
        fixed.add(spouseId);
        queue.push(spouseId);
      }
    }
  }
  return fixed;
}

/**
 * Lists the shifts each person could receive from one row's shift groups. A person
 * can be claimed by more than one group, and the claims are kept as they are.
 */
export function collectShiftClaims<T extends LayoutNode>(
  shiftGroups: Iterable<{ shift: number; nodeIds: string[] }>,
  adj: AdjacencyMaps,
  nodeMap: Map<string, T>,
  pinnedIds: Set<string>,
  descendantsMap: Map<string, Set<string>>,
): Map<string, number[]> {
  const claims = new Map<string, number[]>();
  for (const { shift, nodeIds } of shiftGroups) {
    const ignoreAnchorForIds = new Set(nodeIds);
    for (const nodeId of nodeIds) {
      const subtree = collectSubtree(nodeId, adj, undefined, { anchorMarriedIn: true, ignoreAnchorForIds }, descendantsMap);
      const fixed = fixedSubtreeMembers(subtree, nodeMap, pinnedIds, adj);
      for (const id of subtree) {
        if (fixed.has(id)) continue;
        if (!claims.has(id)) claims.set(id, []);
        claims.get(id)!.push(shift);
      }
    }
  }
  return claims;
}

/**
 * Decides which people move with this row's shifts. A person moves only when every
 * parent moved by the same amount, so a child is never pulled away from a parent that
 * stayed put. A couple moves as one unit or not at all. People are decided by
 * generation, so parents are always decided before their children.
 */
export function acceptExclusiveShifts<T extends LayoutNode>(
  claims: Map<string, number[]>,
  rowShifts: Map<string, number>,
  rowMembers: Map<string, number>,
  adj: AdjacencyMaps,
  nodeMap: Map<string, T>,
  genIndexOf?: Map<string, number>,
): Map<string, number> {
  const accepted = new Map<string, number>();
  const shiftOf = (id: string) => rowShifts.get(id) ?? accepted.get(id) ?? 0;
  const orderOf = (id: string) => genIndexOf?.get(id) ?? nodeMap.get(id)!.y;
  const candidates = [...claims.keys()].filter(id => !rowMembers.has(id)).sort((a, b) => orderOf(a) - orderOf(b));
  const seen = new Set<string>();
  for (const start of candidates) {
    if (seen.has(start)) continue;
    const unit = claimedCoupleUnit(start, claims, rowMembers, adj, seen);
    const shift = commonClaim(unit, claims);
    if (shift === null) continue;
    if (!parentsMoveTogether(unit, shift, adj, shiftOf)) continue;
    for (const id of unit) accepted.set(id, shift);
  }
  return accepted;
}

/** The couple containing `start`, limited to people with claims. Marks each member as seen. */
function claimedCoupleUnit(start: string, claims: Map<string, number[]>, rowMembers: Map<string, number>,
  adj: AdjacencyMaps, seen: Set<string>): string[] {
  const unit = [start];
  seen.add(start);
  for (let head = 0; head < unit.length; head++) {
    for (const spouseId of adj.couplesOf.get(unit[head]!) ?? []) {
      if (claims.has(spouseId) && !rowMembers.has(spouseId) && !seen.has(spouseId)) {
        seen.add(spouseId);
        unit.push(spouseId);
      }
    }
  }
  return unit;
}

/** True when every parent of every unit member moves by `shift` (within EPSILON). */
function parentsMoveTogether(unit: string[], shift: number, adj: AdjacencyMaps,
  shiftOf: (id: string) => number): boolean {
  return unit.every(id =>
    (adj.parentsOf.get(id) ?? []).every(parentId => Math.abs(shiftOf(parentId) - shift) < EPSILON));
}

/** The one shift every member of the unit was claimed with, or null when the claims disagree. */
function commonClaim(unit: string[], claims: Map<string, number[]>): number | null {
  const first = claims.get(unit[0]!)![0]!;
  for (const id of unit) {
    for (const shift of claims.get(id)!) {
      if (Math.abs(shift - first) >= EPSILON) return null;
    }
  }
  return first;
}
