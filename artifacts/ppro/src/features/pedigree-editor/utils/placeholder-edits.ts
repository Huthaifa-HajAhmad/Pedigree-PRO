import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

// The interview draws parents and grandparents before anyone asks about them ("placeholders").
// Risk results and exports leave them out until somebody records something about them.

/** Changing only these fields says nothing about the person. */
const POSITION_FIELDS = new Set<string>(["x", "y", "pinned", "isPlaceholder"]);

function hasNewInformation(before: PedigreeNode, after: PedigreeNode): boolean {
  if (before === after) return false;
  const fields = new Set([...Object.keys(before), ...Object.keys(after)]) as Set<keyof PedigreeNode>;
  return [...fields].some((field) => !POSITION_FIELDS.has(field) && before[field] !== after[field]);
}

/** Both partners of every couple line that is new or has another relationship type. */
function peopleInChangedCouples(before: PedigreeEdge[], after: PedigreeEdge[]): string[] {
  if (before === after) return [];
  const typeBefore = new Map(before.map((e) => [e.id, e.type]));
  return after
    .filter((e) => e.type !== "parent-child" && typeBefore.get(e.id) !== e.type)
    .flatMap((e) => [e.sourceId, e.targetId]);
}

/**
 * Turns a placeholder into a recorded relative when an edit, made anywhere in the editor, adds
 * information about them. Moving or pinning someone does not count.
 */
export function recordEditedPlaceholders(before: CanvasData, after: CanvasData): CanvasData {
  const unaskedBefore = new Map(before.nodes.filter((n) => n.isPlaceholder).map((n) => [n.id, n]));
  if (unaskedBefore.size === 0) return after;

  const inChangedCouple = new Set(peopleInChangedCouples(before.edges, after.edges));
  const edited = after.nodes.filter((n) => {
    const old = unaskedBefore.get(n.id);
    return old !== undefined && n.isPlaceholder && (inChangedCouple.has(n.id) || hasNewInformation(old, n));
  });
  return edited.reduce((canvas, n) => promoteNodeAndPathToProband(canvas, n.id), after);
}

/** Removes everyone the interview has not asked about, with their lines and notes. */
export function removeUnaskedRelatives(canvas: CanvasData): CanvasData {
  const unasked = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  return {
    ...canvas,
    nodes: canvas.nodes.filter((n) => !unasked.has(n.id)),
    edges: canvas.edges.filter((e) => !unasked.has(e.sourceId) && !unasked.has(e.targetId)),
    annotations: canvas.annotations.filter((a) => !unasked.has(a.nodeId)),
  };
}
