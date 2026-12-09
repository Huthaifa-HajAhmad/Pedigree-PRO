import type { PedigreeAnnotation } from "@/features/pedigree-editor/canvas/types";

/**
 * Numbers the notes that hang from the same person at the same side, in list order (0, 1, 2 ...).
 * Free notes are not in the map, so callers treat a missing id as 0.
 */
export function annotationStackIndexes(annotations: PedigreeAnnotation[]): Map<string, number> {
  const grouped = new Map<string, string[]>();
  for (const a of annotations) {
    if (!a.nodeId) continue;
    const key = `${a.nodeId}|${a.position}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(a.id);
  }
  const indexById = new Map<string, number>();
  for (const ids of grouped.values()) {
    ids.forEach((id, idx) => indexById.set(id, idx));
  }
  return indexById;
}
