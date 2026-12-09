import type { CanvasData, PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/** Positions in `anns` of the notes that hang from the same person (or are all free), in list order. */
function siblingIndices(anns: PedigreeAnnotation[], nodeId: string): number[] {
  return anns.flatMap((a, i) => (a.nodeId === nodeId ? [i] : []));
}

/**
 * Moves an annotation one step up or down among the annotations on the same person.
 * Returns the same canvas object when the annotation cannot move.
 */
export function reorderAnnotations(prev: CanvasData, annId: string, direction: "up" | "down"): CanvasData {
  const anns = [...prev.annotations];
  const idx = anns.findIndex((a) => a.id === annId);
  const current = anns[idx];
  if (!current) return prev;

  const siblings = siblingIndices(anns, current.nodeId);
  // Stepping past either end gives an undefined index, so nothing moves.
  const targetIdx = siblings[siblings.indexOf(idx) + (direction === "up" ? -1 : 1)];
  if (targetIdx === undefined) return prev;
  const target = anns[targetIdx];
  if (!target) return prev;

  anns[idx] = target;
  anns[targetIdx] = current;
  return { ...prev, annotations: anns };
}
