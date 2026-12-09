import { ROW_TOLERANCE } from "@/lib/layout-rows";
import { connectorGeometry } from "./connector-geometry-cache";
import { getIntermediateNodes } from "./intermediate-nodes";
import type { PedigreeEdge, PedigreeNode } from "./types";

/**
 * Greedily assigns a non-conflicting Y-track index (0, 1, 2...) to overlapping relationship loop edges.
 */
export function computeEdgeLoopTrack(
  edgeId: string,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>
): number {
  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).tracks;
  const cached = cache.get(edgeId);
  if (cached !== undefined) return cached;
  // One pass gives a track to every loop on the row. Store all of them, so the other loops on
  // this row are answered from the cache instead of repeating the pass.
  const rowTracks = computeRowLoopTracks(edgeId, allEdges, nodes, renderOffsets);
  for (const [id, track] of rowTracks) cache.set(id, track);
  return rowTracks.get(edgeId) ?? 0;
}

/**
 * The loop edges (not family drops) whose two people sit on the row at `rowY` and have someone between them.
 */
export function loopEdgesOnRow(
  rowY: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  nodeMap: Map<string, PedigreeNode>,
  renderOffsets?: Map<string, number>
): PedigreeEdge[] {
  return allEdges.filter((e) => {
    if (e.type === "parent-child") return false;
    const sNode = nodeMap.get(e.sourceId);
    const tNode = nodeMap.get(e.targetId);
    if (!sNode || !tNode) return false;

    const sy = sNode.y + (renderOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (renderOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - rowY) > ROW_TOLERANCE || Math.abs(ty - rowY) > ROW_TOLERANCE) return false;

    return getIntermediateNodes(sNode, tNode, nodes, renderOffsets).length > 0;
  });
}

interface LoopInterval {
  edgeId: string;
  minX: number;
  maxX: number;
}

// Gives each loop the lowest track on which it does not overlap a loop already placed there.
function assignLoopTracks(loopIntervals: LoopInterval[]): Map<string, number> {
  const trackMap = new Map<string, number>();
  for (const item of loopIntervals) {
    let track = 0;
    while (true) {
      let conflict = false;
      for (const other of loopIntervals) {
        const otherTrack = trackMap.get(other.edgeId);
        if (otherTrack === track) {
          // Check overlap
          const overlap = Math.max(item.minX, other.minX) < Math.min(item.maxX, other.maxX) - 5;
          if (overlap) {
            conflict = true;
            break;
          }
        }
      }
      if (!conflict) {
        trackMap.set(item.edgeId, track);
        break;
      }
      track++;
    }
  }
  return trackMap;
}

// Returns the track of every loop on the row of the given edge, keyed by edge id.
function computeRowLoopTracks(
  edgeId: string,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>
): Map<string, number> {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const targetEdge = allEdges.find((e) => e.id === edgeId);
  if (!targetEdge) return new Map();

  const src = nodeMap.get(targetEdge.sourceId);
  const tgt = nodeMap.get(targetEdge.targetId);
  if (!src || !tgt) return new Map();

  const targetY = src.y + (renderOffsets?.get(src.id) ?? 0);
  const rowLoopEdges = loopEdgesOnRow(targetY, allEdges, nodes, nodeMap, renderOffsets);

  // Map to intervals and sort
  const loopIntervals = rowLoopEdges.map((e) => {
    const sNode = nodeMap.get(e.sourceId)!;
    const tNode = nodeMap.get(e.targetId)!;
    const minX = Math.min(sNode.x, tNode.x);
    const maxX = Math.max(sNode.x, tNode.x);
    return { edgeId: e.id, minX, maxX };
  }).sort((a, b) => b.minX - a.minX || (a.maxX - a.minX) - (b.maxX - b.minX));

  return assignLoopTracks(loopIntervals);
}

/**
 * Computes the maximum track index assigned to any loop edge on the given row.
 */
export function computeMaxLoopTrackOnRow(
  rowY: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>
): number {
  const cache = connectorGeometry(nodes, allEdges, renderOffsets, renderOffsets).maxTracks;
  const cacheKey = rowY;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) return cached;
  const result = computeMaxLoopTrackOnRowUncached(rowY, allEdges, nodes, renderOffsets);
  cache.set(cacheKey, result);
  return result;
}

function computeMaxLoopTrackOnRowUncached(
  rowY: number,
  allEdges: PedigreeEdge[],
  nodes: PedigreeNode[],
  renderOffsets?: Map<string, number>
): number {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const rowLoopEdges = loopEdgesOnRow(rowY, allEdges, nodes, nodeMap, renderOffsets);
  if (rowLoopEdges.length === 0) return 0;

  let maxTrack = 0;
  for (const e of rowLoopEdges) {
    const track = computeEdgeLoopTrack(e.id, allEdges, nodes, renderOffsets);
    if (track > maxTrack) maxTrack = track;
  }

  return maxTrack;
}
