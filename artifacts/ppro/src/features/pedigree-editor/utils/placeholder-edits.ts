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

/**
 * The people an added or changed line says something about: both partners of a couple, someone who
 * becomes a twin, and both ends of a new parent-child line. A new line to another unasked relative
 * says nothing, because the interview draws those itself.
 */
function peopleOnChangedLines(before: CanvasData, after: CanvasData): string[] {
  if (before.edges === after.edges) return [];
  const oldEdges = new Map(before.edges.map((e) => [e.id, e]));
  const unaskedIds = new Set(after.nodes.filter((n) => n.isPlaceholder).map((n) => n.id));
  return after.edges.flatMap((e) => {
    const old = oldEdges.get(e.id);
    if (old === e) return [];
    if (e.type !== "parent-child") return old?.type === e.type ? [] : [e.sourceId, e.targetId];
    if (old) return old.twinGroup === e.twinGroup && old.twinType === e.twinType ? [] : [e.targetId];
    return unaskedIds.has(e.sourceId) && unaskedIds.has(e.targetId) ? [] : [e.sourceId, e.targetId];
  });
}

/** The people whose notes are new or have other text. Moving or restyling a note does not count. */
function peopleWithChangedNotes(before: CanvasData, after: CanvasData): string[] {
  if (before.annotations === after.annotations) return [];
  const oldText = new Map(before.annotations.map((a) => [a.id, a.text]));
  return after.annotations.filter((a) => oldText.get(a.id) !== a.text).map((a) => a.nodeId);
}

/**
 * Turns a placeholder into a recorded relative when an edit, made anywhere in the editor, adds
 * information about them. Moving or pinning someone does not count.
 */
export function recordEditedPlaceholders(before: CanvasData, after: CanvasData): CanvasData {
  const unaskedBefore = new Map(before.nodes.filter((n) => n.isPlaceholder).map((n) => [n.id, n]));
  if (unaskedBefore.size === 0) return after;

  const mentioned = new Set([...peopleOnChangedLines(before, after), ...peopleWithChangedNotes(before, after)]);
  const edited = after.nodes.filter((n) => {
    const old = unaskedBefore.get(n.id);
    return old !== undefined && n.isPlaceholder && (mentioned.has(n.id) || hasNewInformation(old, n));
  });
  return edited.reduce((canvas, n) => promoteNodeAndPathToProband(canvas, n.id), after);
}

/**
 * Marking someone affected or carrier, or taking that away, answers the interview's status question.
 * Edits that set the interview data themselves, such as choosing "Unknown", are left as they are.
 */
export function recordStatusAnswers(before: CanvasData, after: CanvasData): CanvasData {
  if (before.nodes === after.nodes) return after;
  const oldNodes = new Map(before.nodes.map((n) => [n.id, n]));
  let changed = false;
  const nodes = after.nodes.map((n) => {
    const old = oldNodes.get(n.id);
    if (!old || old === n || !n.interview?.statusUnknown || old.interview !== n.interview) return n;
    if (Boolean(old.affected) === Boolean(n.affected) && Boolean(old.carrier) === Boolean(n.carrier)) return n;
    changed = true;
    return { ...n, interview: { ...n.interview, statusUnknown: false, statusAsked: true } };
  });
  return changed ? { ...after, nodes } : after;
}

/** Takes the twin marks off anyone whose twin is no longer on the chart. */
function dropSingleTwins(edges: PedigreeEdge[]): PedigreeEdge[] {
  const members = new Map<string, Set<string>>();
  for (const e of edges) {
    if (e.twinGroup) members.set(e.twinGroup, (members.get(e.twinGroup) ?? new Set()).add(e.targetId));
  }
  return edges.map((e) =>
    e.twinGroup && members.get(e.twinGroup)!.size < 2 ? { ...e, twinGroup: undefined, twinType: undefined } : e,
  );
}

/** Removes everyone the interview has not asked about, with their lines and notes. */
export function removeUnaskedRelatives(canvas: CanvasData): CanvasData {
  const unasked = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  return {
    ...canvas,
    nodes: canvas.nodes.filter((n) => !unasked.has(n.id)),
    edges: dropSingleTwins(canvas.edges.filter((e) => !unasked.has(e.sourceId) && !unasked.has(e.targetId))),
    annotations: canvas.annotations.filter((a) => !unasked.has(a.nodeId)),
  };
}
