import type { PedigreeEditorState, PedigreeEditorAction } from "./types";
import type { CanvasData, PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { recordEditedPlaceholders, recordStatusAnswers } from "@/features/pedigree-editor/utils/placeholder-edits";

function buildParentsByChild(edges: readonly PedigreeEdge[]): Map<string, string[]> {
  const parentsByChild = new Map<string, string[]>();
  for (const e of edges) {
    if (e.type !== "parent-child") continue;
    let list = parentsByChild.get(e.targetId);
    if (!list) {
      list = [];
      parentsByChild.set(e.targetId, list);
    }
    list.push(e.sourceId);
  }
  return parentsByChild;
}

// Helper function to traverse and collect all ancestors of a node using pre-indexed parent adjacency
function getAncestors(
  nodeId: string,
  parentsByChild: Map<string, string[]>,
  cache: Map<string, Set<string>>,
): Set<string> {
  const cached = cache.get(nodeId);
  if (cached) return cached;

  const ancestors = new Set<string>();
  const queue = [nodeId];
  const visited = new Set<string>();
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++]!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    for (const parentId of parentsByChild.get(curr) ?? []) {
      ancestors.add(parentId);
      if (!visited.has(parentId)) {
        queue.push(parentId);
      }
    }
  }
  cache.set(nodeId, ancestors);
  return ancestors;
}

export function autoDetectConsanguinity(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  let hasCandidateCouple = false;
  for (const edge of edges) {
    if (edge.type === "couple") {
      hasCandidateCouple = true;
      break;
    }
  }
  if (!hasCandidateCouple) return edges;

  const parentsByChild = buildParentsByChild(edges);
  if (parentsByChild.size === 0) return edges;

  const ancestorCache = new Map<string, Set<string>>();
  let result: PedigreeEdge[] | null = null;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i]!;
    if (edge.type !== "couple") {
      if (result) result.push(edge);
      continue;
    }

    const ancestorsSource = getAncestors(edge.sourceId, parentsByChild, ancestorCache);
    const ancestorsTarget = getAncestors(edge.targetId, parentsByChild, ancestorCache);

    let isConsanguineous = false;
    const [smaller, larger] =
      ancestorsSource.size <= ancestorsTarget.size
        ? [ancestorsSource, ancestorsTarget]
        : [ancestorsTarget, ancestorsSource];
    for (const anc of smaller) {
      if (larger.has(anc)) {
        isConsanguineous = true;
        break;
      }
    }

    if (isConsanguineous) {
      if (!result) {
        result = edges.slice(0, i);
      }
      result.push({ ...edge, type: "consanguinity" });
    } else if (result) {
      result.push(edge);
    }
  }

  return result ?? edges;
}

export function autoDetectInvertedCouples(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  let result: PedigreeEdge[] | null = null;

  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]!;
    let nextEdge = e;

    if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      const n1 = nodeMap.get(e.sourceId);
      const n2 = nodeMap.get(e.targetId);
      if (n1 && n2) {
        const male = n1.type === "male" ? n1 : n2.type === "male" ? n2 : null;
        const female = n1.type === "female" ? n1 : n2.type === "female" ? n2 : null;
        if (male && female && male.id !== female.id) {
          if (male.x !== 0 || female.x !== 0) {
            const isInverted = male.x > female.x;
            if (e.inverted !== isInverted) {
              nextEdge = { ...e, inverted: isInverted };
            }
          }
        }
      }
    }

    if (nextEdge !== e && !result) {
      result = edges.slice(0, i);
    }
    if (result) {
      result.push(nextEdge);
    }
  }

  return result ?? edges;
}

function applyCanvasUpdate(
  state: PedigreeEditorState,
  prev: CanvasData,
  edited: CanvasData,
  pushHistory: boolean,
): PedigreeEditorState {
  const next = recordEditedPlaceholders(prev, recordStatusAnswers(prev, edited));
  const withInverted = autoDetectInvertedCouples(next.nodes, next.edges);
  const updatedEdges = next.edges !== prev.edges ? autoDetectConsanguinity(next.nodes, withInverted) : withInverted;
  const nextCanvas = updatedEdges === next.edges ? next : { ...next, edges: updatedEdges };

  return {
    ...state,
    canvas: nextCanvas,
    history: pushHistory ? [...state.history.slice(-49), prev] : state.history,
    future: pushHistory ? [] : state.future,
  };
}

export function pedigreeEditorReducer(state: PedigreeEditorState, action: PedigreeEditorAction): PedigreeEditorState {
  switch (action.type) {
    case "SET_STATE": {
      const selectionChanged =
        ("selectedIds" in action.patch || "selectedAnnotationId" in action.patch) &&
        !("forcePropertiesPanel" in action.patch);
      return {
        ...state,
        ...action.patch,
        ...(selectionChanged ? { forcePropertiesPanel: false } : {}),
      };
    }

    case "SET_CANVAS": {
      const canvas = { ...action.canvas };
      canvas.edges = autoDetectInvertedCouples(canvas.nodes, canvas.edges);
      canvas.edges = autoDetectConsanguinity(canvas.nodes, canvas.edges);
      return { ...state, canvas };
    }

    case "ENTER_PREVIEW": {
      const liveCanvasCache = state.liveCanvasCache || state.canvas;
      const canvas = { ...action.canvas };
      canvas.edges = autoDetectInvertedCouples(canvas.nodes, canvas.edges);
      canvas.edges = autoDetectConsanguinity(canvas.nodes, canvas.edges);
      return {
        ...state,
        liveCanvasCache,
        canvas,
        isPreviewMode: true,
        previewVersionId: action.versionId,
      };
    }

    case "EXIT_PREVIEW": {
      if (!state.liveCanvasCache) return state;
      return {
        ...state,
        canvas: state.liveCanvasCache,
        liveCanvasCache: null,
        isPreviewMode: false,
        previewVersionId: null,
      };
    }

    case "TOGGLE_VISUAL_DIFF": {
      return {
        ...state,
        showVisualDiff: action.enabled,
      };
    }

    case "UPDATE_CANVAS": {
      return applyCanvasUpdate(state, state.canvas, action.updater(state.canvas), action.pushHistory !== false);
    }

    case "UPDATE_CANVAS_AND_SELECT": {
      const { canvas: next, selectedId } = action.run(state.canvas);
      const updated = applyCanvasUpdate(state, state.canvas, next, action.pushHistory !== false);
      if (!selectedId) return updated;
      return {
        ...updated,
        selectedIds: new Set([selectedId]),
        selectedAnnotationId: null,
        forcePropertiesPanel: false,
      };
    }

    case "UNDO": {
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

    case "REDO": {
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

    case "REMOVE_EDGES": {
      const removeSet = new Set(action.edgeIds);
      const newEdges = state.canvas.edges.filter((e) => !removeSet.has(e.id));
      const prev = state.canvas;
      const withInverted = autoDetectInvertedCouples(state.canvas.nodes, newEdges);
      const updatedEdges = autoDetectConsanguinity(state.canvas.nodes, withInverted);
      return {
        ...state,
        canvas: { ...state.canvas, edges: updatedEdges },
        history: [...state.history.slice(-49), prev],
        future: [],
      };
    }

    default:
      return state;
  }
}
