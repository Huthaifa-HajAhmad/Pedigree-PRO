import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { parentIdsOf } from "@/features/pedigree-editor/panels/properties/bulk-selection/relationship-analysis";

/**
 * The context node plus every other selected node that shares one of its parents.
 * Returns null when the context node has no parents or no selected sibling.
 */
export function twinSiblingIds(ctxNodeId: string, selectedIds: Set<string>, canvasEdges: PedigreeEdge[]): string[] | null {
  const ctxParents = new Set(parentIdsOf(ctxNodeId, canvasEdges));
  if (ctxParents.size === 0) return null;
  const siblings: string[] = [];
  for (const sid of selectedIds) {
    if (sid === ctxNodeId) continue;
    if (parentIdsOf(sid, canvasEdges).some((p) => ctxParents.has(p))) siblings.push(sid);
  }
  if (siblings.length === 0) return null;
  return [ctxNodeId, ...siblings];
}
