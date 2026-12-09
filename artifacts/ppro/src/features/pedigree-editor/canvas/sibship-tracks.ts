import type { PedigreeEdge, PedigreeNode } from "./types";
import { ROW_TOLERANCE } from "@/lib/layout-rows";
import { groupFamiliesByParents, type FamilyGroup } from "@/lib/layout-shared";

/** The horizontal span of one family's sibling bar. `key` names the family by its sorted parent ids. */
export interface SibshipInterval { key: string; minX: number; maxX: number }
export interface SibshipTracks { tracks: Map<string, number>; maxTrack: number }

/**
 * Finds the sibling-bar span of every family whose children sit on the row at `childY`.
 * The spans are returned in the order the families were found.
 */
export function sibshipRowIntervals(
  childY: number, allEdges: PedigreeEdge[], nodes: PedigreeNode[], childOffsets?: Map<string, number>,
): SibshipInterval[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const pcEdges = allEdges.filter((e) => e.type === "parent-child");
  const families = familiesOnRow(childY, pcEdges, nodeMap, childOffsets);
  const twinOfChild = new Map<string, string>();
  for (const e of pcEdges) {
    if (e.twinGroup) twinOfChild.set(e.targetId, e.twinGroup);
  }
  const intervals: SibshipInterval[] = [];
  for (const [key, family] of families) {
    const interval = familyBarSpan(key, family, nodeMap, twinOfChild);
    if (interval) intervals.push(interval);
  }
  return intervals;
}

// Families whose children are on the row at childY, keyed by their sorted parent ids.
function familiesOnRow(
  childY: number, pcEdges: PedigreeEdge[], nodeMap: Map<string, PedigreeNode>, childOffsets?: Map<string, number>,
): Map<string, FamilyGroup> {
  const childParentsRow = new Map<string, string[]>();
  for (const e of pcEdges) {
    const cNode = nodeMap.get(e.targetId);
    if (!cNode) continue;
    const cy = cNode.y + (childOffsets?.get(e.targetId) ?? 0);
    if (Math.abs(cy - childY) > ROW_TOLERANCE) continue;
    const parents = childParentsRow.get(e.targetId);
    if (parents) parents.push(e.sourceId);
    else childParentsRow.set(e.targetId, [e.sourceId]);
  }
  return new Map(groupFamiliesByParents(childParentsRow).map((fam) => [[...fam.parentIds].sort().join("|"), fam]));
}

// The bar runs from the outermost child (twins count as one point at their middle) to the parent centre.
function familyBarSpan(
  key: string, family: FamilyGroup, nodeMap: Map<string, PedigreeNode>, twinOfChild: Map<string, string>,
): SibshipInterval | null {
  const famChildren = family.childIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (famChildren.length === 0) return null;

  const twinGroups = new Map<string, PedigreeNode[]>();
  for (const c of famChildren) {
    const tg = twinOfChild.get(c.id);
    if (tg) {
      if (!twinGroups.has(tg)) twinGroups.set(tg, []);
      twinGroups.get(tg)!.push(c);
    }
  }
  const twinChildIds = new Set<string>();
  const twinDropMidXs: number[] = [];
  for (const [, members] of twinGroups) {
    if (members.length < 2) continue;
    for (const m of members) twinChildIds.add(m.id);
    twinDropMidXs.push(members.reduce((sum, m) => sum + m.x, 0) / members.length);
  }

  const allBarXs = [...famChildren.filter((c) => !twinChildIds.has(c.id)).map((c) => c.x), ...twinDropMidXs];
  const parents = family.parentIds.map((id) => nodeMap.get(id)).filter((n): n is PedigreeNode => !!n);
  if (parents.length > 0) {
    allBarXs.push(parents.length === 2 ? (parents[0]!.x + parents[1]!.x) / 2 : parents[0]!.x);
  }
  if (allBarXs.length === 0) return null;
  return { key, minX: Math.min(...allBarXs), maxX: Math.max(...allBarXs) };
}

/**
 * Gives each sibling bar the lowest track number that does not overlap another bar on
 * the same track. The result depends only on the intervals passed in.
 */
export function assignSibshipTracks(intervals: SibshipInterval[]): SibshipTracks {
  const ordered = [...intervals].sort((a, b) => a.minX - b.minX || (a.maxX - a.minX) - (b.maxX - b.minX));
  // trackEnds[t] is the furthest right end of the bars already on track t. The bars are visited
  // from left to right, so a bar on track t overlaps the next bar exactly when its right end
  // reaches that bar's left end (within the 5-pixel gap). Only the furthest end matters.
  const trackEnds: number[] = [];
  const trackMap = new Map<string, number>();
  for (const item of ordered) {
    let track = 0;
    while (track < trackEnds.length && trackEnds[track]! + 5 >= item.minX) track++;
    trackEnds[track] = Math.max(trackEnds[track] ?? -Infinity, item.maxX);
    trackMap.set(item.key, track);
  }
  return { tracks: trackMap, maxTrack: Math.max(0, trackEnds.length - 1) };
}
