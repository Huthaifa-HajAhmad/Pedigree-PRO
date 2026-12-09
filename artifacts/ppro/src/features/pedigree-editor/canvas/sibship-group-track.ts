import { connectorGeometry } from "./connector-geometry-cache";
import { assignSibshipTracks, sibshipRowIntervals, type SibshipInterval, type SibshipTracks } from "./sibship-tracks";
import { nodeMapOf } from "./node-maps";
import type { PedigreeEdge, PedigreeNode } from "./types";

/**
 * Greedily assigns non-conflicting Y-track indices to horizontally
 * overlapping sibling bars on the same generation row, and returns
 * the track index for the target family along with the maximum track index on the row.
 */
export function computeSibshipGroupTrackAndMax(
  parentIds: string[],
  childIds: string[],
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  parentOffsets?: Map<string, number>,
  childOffsets?: Map<string, number>,
): { track: number; maxTrack: number } {
  const child = nodeMapOf(nodes).get(childIds[0] ?? "");
  if (!child) return { track: 0, maxTrack: 0 };
  const childY = child.y + (childOffsets?.get(child.id) ?? 0);
  // Every family on one row shares the row's tracks, so the row is worked out once per geometry.
  const rows = connectorGeometry(nodes, allEdges, parentOffsets, childOffsets).sibshipRows;
  let row = rows.get(childY);
  if (!row) {
    row = sibshipRowTracks(sibshipRowIntervals(childY, allEdges, nodes, childOffsets));
    rows.set(childY, row);
  }
  return { track: row.tracks.get([...parentIds].sort().join("|")) ?? 0, maxTrack: row.maxTrack };
}

// A row's tracks depend only on its intervals, so the intervals are the cache key. The key does not
// include offsets or positions, so a row whose families did not move keeps its tracks during a drag.
const sibshipRowCache = new Map<string, SibshipTracks>();
const SIBSHIP_ROW_CACHE_LIMIT = 1000;

function sibshipRowTracks(intervals: SibshipInterval[]): SibshipTracks {
  const key = JSON.stringify(intervals.map((i) => [i.key, i.minX, i.maxX]));
  let row = sibshipRowCache.get(key);
  if (!row) {
    row = assignSibshipTracks(intervals);
    if (sibshipRowCache.size >= SIBSHIP_ROW_CACHE_LIMIT) sibshipRowCache.clear();
    sibshipRowCache.set(key, row);
  }
  return row;
}

/**
 * Greedily assigns a non-conflicting Y-track index (0, 1, 2...) to horizontally
 * overlapping sibling bars on the same generation row.
 */
export function computeSibshipGroupTrack(
  parentIds: string[],
  childIds: string[],
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  parentOffsets?: Map<string, number>,
  childOffsets?: Map<string, number>,
): number {
  return computeSibshipGroupTrackAndMax(parentIds, childIds, allEdges, nodes, parentOffsets, childOffsets).track;
}
