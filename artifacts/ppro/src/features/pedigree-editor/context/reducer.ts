import { getAncestors } from "./ancestry";
import type { PedigreeEditorState, PedigreeEditorAction } from "./types";
import type { CanvasData, PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

type UpdateCanvasAction = Extract<PedigreeEditorAction, { type: "UPDATE_CANVAS" }>;

// Remembers the last answer of the ancestry search. The answer depends only on which edges
// exist, not on where people are drawn, so position-only updates (every drag frame) reuse it.
let consanguinityMemo: { key: string; flags: boolean[] } | null = null;

// For each edge, whether it is a couple or consanguinity edge whose partners share an ancestor.
function consanguineousCouples(edges: PedigreeEdge[]): boolean[] {
  const key = JSON.stringify(edges.map((e) => [e.id, e.type, e.sourceId, e.targetId]));
  if (consanguinityMemo?.key === key) return consanguinityMemo.flags;

  const flags = edges.map((edge) => {
    if (edge.type !== "couple" && edge.type !== "consanguinity") return false;
    const ancestorsSource = getAncestors(edge.sourceId, edges);
    const ancestorsTarget = getAncestors(edge.targetId, edges);
    for (const anc of ancestorsSource) {
      if (ancestorsTarget.has(anc)) return true;
    }
    return false;
  });
  consanguinityMemo = { key, flags };
  return flags;
}

// Returns the same array when no edge changes, so later updates can keep the edges identity.
export function autoDetectConsanguinity(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  const flags = consanguineousCouples(edges);
  let changed = false;
  const updated = edges.map((edge, i): PedigreeEdge => {
    if (edge.type !== "couple" || !flags[i]) return edge;
    changed = true;
    return { ...edge, type: "consanguinity" };
  });
  return changed ? updated : edges;
}

const PARTNER_EDGE_TYPES: ReadonlySet<PedigreeEdge["type"]> = new Set(["couple", "consanguinity", "divorced", "separated"]);

// The male and female of a pair of people, or null when the two are not one male and one female.
function sexedPartners(n1: PedigreeNode, n2: PedigreeNode): { male: PedigreeNode; female: PedigreeNode } | null {
  const male = n1.type === "male" ? n1 : n2.type === "male" ? n2 : null;
  const female = n1.type === "female" ? n1 : n2.type === "female" ? n2 : null;
  if (!male || !female || male.id === female.id) return null;
  return { male, female };
}

// Sets `inverted` on a partner edge from the drawn positions. Returns the same edge when nothing changes.
function withInvertedFlag(e: PedigreeEdge, nodeMap: Map<string, PedigreeNode>): PedigreeEdge {
  if (!PARTNER_EDGE_TYPES.has(e.type)) return e;
  const n1 = nodeMap.get(e.sourceId);
  const n2 = nodeMap.get(e.targetId);
  if (!n1 || !n2) return e;
  const partners = sexedPartners(n1, n2);
  if (!partners || (partners.male.x === 0 && partners.female.x === 0)) return e;
  const isInverted = partners.male.x > partners.female.x;
  return e.inverted === isInverted ? e : { ...e, inverted: isInverted };
}

// Returns the same array when no edge changes, so later updates can keep the edges identity.
export function autoDetectInvertedCouples(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  let changed = false;
  const updated = edges.map((e): PedigreeEdge => {
    const next = withInvertedFlag(e, nodeMap);
    if (next !== e) changed = true;
    return next;
  });
  return changed ? updated : edges;
}

// Runs both automatic checks: inverted couples first, then consanguinity.
function withDetectedCouples(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  return autoDetectConsanguinity(nodes, autoDetectInvertedCouples(nodes, edges));
}

function setCanvas(state: PedigreeEditorState, canvas: CanvasData): PedigreeEditorState {
  return { ...state, canvas: { ...canvas, edges: withDetectedCouples(canvas.nodes, canvas.edges) } };
}

function enterPreview(state: PedigreeEditorState, canvas: CanvasData, versionId: number | null): PedigreeEditorState {
  const liveCanvasCache = state.liveCanvasCache || state.canvas;
  return {
    ...state,
    liveCanvasCache,
    canvas: { ...canvas, edges: withDetectedCouples(canvas.nodes, canvas.edges) },
    isPreviewMode: true,
    previewVersionId: versionId,
  };
}

function exitPreview(state: PedigreeEditorState): PedigreeEditorState {
  if (!state.liveCanvasCache) return state;
  return {
    ...state,
    canvas: state.liveCanvasCache,
    liveCanvasCache: null,
    isPreviewMode: false,
    previewVersionId: null,
  };
}

function updateCanvas(state: PedigreeEditorState, action: UpdateCanvasAction): PedigreeEditorState {
  const prev = state.canvas;
  const next = action.updater(prev);
  if ("reason" in next) {
    return { ...state, layoutFailureCount: state.layoutFailureCount + 1, layoutFailureReason: next.reason, layoutFailureNodeIds: next.nodeIds };
  }
  if (next === prev) return state;
  const pushHistory = action.pushHistory !== false;
  return {
    ...state,
    canvas: { ...next, edges: withDetectedCouples(next.nodes, next.edges) },
    selectedIds: action.selectedIdsOnSuccess ?? state.selectedIds,
    history: pushHistory ? [...state.history.slice(-49), prev] : state.history,
    future: pushHistory ? [] : state.future,
  };
}

function undo(state: PedigreeEditorState): PedigreeEditorState {
  if (!state.history.length) return state;
  const last = state.history[state.history.length - 1];
  if (!last) return state;
  return {
    ...state,
    canvas: last,
    history: state.history.slice(0, -1),
    future: [...state.future.slice(-49), state.canvas],
  };
}

function redo(state: PedigreeEditorState): PedigreeEditorState {
  if (!state.future.length) return state;
  const last = state.future[state.future.length - 1];
  if (!last) return state;
  return {
    ...state,
    canvas: last,
    future: state.future.slice(0, -1),
    history: [...state.history.slice(-49), state.canvas],
  };
}

function removeEdges(state: PedigreeEditorState, edgeIds: string[]): PedigreeEditorState {
  const removeSet = new Set(edgeIds);
  const newEdges = state.canvas.edges.filter((e) => !removeSet.has(e.id));
  const prev = state.canvas;
  return {
    ...state,
    canvas: { ...state.canvas, edges: withDetectedCouples(state.canvas.nodes, newEdges) },
    history: [...state.history.slice(-49), prev],
    future: [],
  };
}

export function pedigreeEditorReducer(
  state: PedigreeEditorState,
  action: PedigreeEditorAction,
): PedigreeEditorState {
  switch (action.type) {
    case "SET_STATE":
      return { ...state, ...action.patch };
    case "SET_CANVAS":
      return setCanvas(state, action.canvas);
    case "ENTER_PREVIEW":
      return enterPreview(state, action.canvas, action.versionId);
    case "EXIT_PREVIEW":
      return exitPreview(state);
    case "TOGGLE_VISUAL_DIFF":
      return { ...state, showVisualDiff: action.enabled };
    case "UPDATE_CANVAS":
      return updateCanvas(state, action);
    case "UNDO":
      return undo(state);
    case "REDO":
      return redo(state);
    case "REMOVE_EDGES":
      return removeEdges(state, action.edgeIds);
    default:
      return state;
  }
}
