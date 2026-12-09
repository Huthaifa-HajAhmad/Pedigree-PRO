import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

/**
 * Returns the edge list with any existing couple or consanguinity link between
 * the two people removed, then a new link of the given type added.
 */
export function replaceCoupleLink(
  edges: PedigreeEdge[],
  sourceId: string,
  targetId: string,
  type: "couple" | "consanguinity",
): PedigreeEdge[] {
  const isSamePair = (ed: PedigreeEdge) =>
    (ed.sourceId === sourceId && ed.targetId === targetId) || (ed.sourceId === targetId && ed.targetId === sourceId);
  return [
    ...edges.filter(ed => !((ed.type === "couple" || ed.type === "consanguinity") && isSamePair(ed))),
    { id: `e${Date.now()}`, type, sourceId, targetId },
  ];
}
