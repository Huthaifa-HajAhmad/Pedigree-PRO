import { ROW_TOLERANCE } from "@/lib/layout-rows";
import type { PedigreeNode } from "./types";
import { nodesNearRow } from "./row-index";

/**
 * Finds all nodes horizontally between n1 and n2 on the same generation row.
 */
export function getIntermediateNodes(
  n1: PedigreeNode,
  n2: PedigreeNode,
  allNodes: PedigreeNode[],
  renderOffsets?: Map<string, number>
): PedigreeNode[] {
  const y1 = n1.y + (renderOffsets?.get(n1.id) ?? 0);
  const y2 = n2.y + (renderOffsets?.get(n2.id) ?? 0);

  // They must be on approximately the same row
  if (Math.abs(y1 - y2) > ROW_TOLERANCE) {
    return [];
  }

  const minX = Math.min(n1.x, n2.x);
  const maxX = Math.max(n1.x, n2.x);

  // Only people on this row are checked. Those are found with the row index, not a scan of everyone.
  return nodesNearRow(allNodes, renderOffsets, y1, ROW_TOLERANCE).filter((n) => {
    if (n.id === n1.id || n.id === n2.id) return false;
    // Horizontally in between (with small margin to avoid floating point matches)
    return n.x > minX + 5 && n.x < maxX - 5;
  });
}
