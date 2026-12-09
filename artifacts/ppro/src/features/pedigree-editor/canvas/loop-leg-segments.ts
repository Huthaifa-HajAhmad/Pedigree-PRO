import { ROW_TOLERANCE } from "@/lib/layout-rows";
import type { LabelDrawingConfig } from "./canvasUtils";
import { getIntermediateNodes } from "./intermediate-nodes";
import { computeEdgeLoopTrack } from "./loop-tracks";
import { computeRelationDropY } from "./relation-drop";
import type { PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "./types";

// The vertical legs of the other loops on this row. A loop's horizontal line hops over these.
// Family drops are not listed: a drop hops over a loop instead, so each crossing gets one bridge.
export function computeLoopLegSegments(
  targetY: number, allEdges: PedigreeEdge[], nodes: PedigreeNode[], renderOffsets: Map<string, number> | undefined,
  S: number, showAutoLabels: boolean, autoLabels?: Map<string, string>,
  config?: LabelDrawingConfig,
  annotations?: PedigreeAnnotation[],
): Array<{ x: number; top: number; bottom: number; edgeId?: string }> {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const segments: Array<{ x: number; top: number; bottom: number; edgeId?: string }> = [];

  // 1. Check all other loop edges' vertical drop lines
  for (const other of allEdges) {
    if (other.type === "parent-child") continue;

    const sNode = nodeMap.get(other.sourceId);
    const tNode = nodeMap.get(other.targetId);
    if (!sNode || !tNode) continue;

    const sy = sNode.y + (renderOffsets?.get(sNode.id) ?? 0);
    const ty = tNode.y + (renderOffsets?.get(tNode.id) ?? 0);
    if (Math.abs(sy - targetY) > ROW_TOLERANCE || Math.abs(ty - targetY) > ROW_TOLERANCE) continue;

    const otherIntermediates = getIntermediateNodes(sNode, tNode, nodes, renderOffsets);
    if (otherIntermediates.length === 0) continue;

    const otherLeftX = Math.min(sNode.x, tNode.x);
    const otherRightX = Math.max(sNode.x, tNode.x);

    // Compute other loop's Y drop
    const otherBaseY = computeRelationDropY(
      sNode,
      tNode,
      otherIntermediates,
      nodes,
      annotations ?? [],
      S,
      renderOffsets,
      showAutoLabels,
      autoLabels,
      config
    );
    const otherTrack = computeEdgeLoopTrack(other.id, allEdges, nodes, renderOffsets);
    const otherYDrop = otherBaseY + otherTrack * 8;

    const nodeY = targetY + S / 2;

    const minVal = Math.min(nodeY, otherYDrop);
    const maxVal = Math.max(nodeY, otherYDrop);

    segments.push({ x: otherLeftX, top: minVal, bottom: maxVal, edgeId: other.id });
    segments.push({ x: otherRightX, top: minVal, bottom: maxVal, edgeId: other.id });
  }

  return segments;
}
