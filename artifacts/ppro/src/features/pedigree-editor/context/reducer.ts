import type { PedigreeEditorState, PedigreeEditorAction } from "./types";
import type { CanvasData, PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

// Helper function to traverse and collect all ancestors of a node
function getAncestors(nodeId: string, edges: PedigreeEdge[]): Set<string> {
  const ancestors = new Set<string>();
  const queue = [nodeId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    // Find parent-child edges where curr is the child
    for (const e of edges) {
      if (e.type === "parent-child" && e.targetId === curr) {
        ancestors.add(e.sourceId);
        queue.push(e.sourceId);
      }
    }
  }
  return ancestors;
}

export function autoDetectConsanguinity(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  return edges.map((edge) => {
    if (edge.type !== "couple" && edge.type !== "consanguinity") {
      return edge;
    }

    const ancestorsSource = getAncestors(edge.sourceId, edges);
    const ancestorsTarget = getAncestors(edge.targetId, edges);

    // Check for common ancestors
    let isConsanguineous = false;
    for (const anc of ancestorsSource) {
      if (ancestorsTarget.has(anc)) {
        isConsanguineous = true;
        break;
      }
    }

    let finalType = edge.type;
    if (isConsanguineous && edge.type === "couple") {
      finalType = "consanguinity";
    }

    if (edge.type !== finalType) {
      return { ...edge, type: finalType };
    }
    return edge;
  });
}

export function autoDetectInvertedCouples(nodes: PedigreeNode[], edges: PedigreeEdge[]): PedigreeEdge[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return edges.map((e) => {
    if (e.type === "couple" || e.type === "consanguinity" || e.type === "divorced" || e.type === "separated") {
      const n1 = nodeMap.get(e.sourceId);
      const n2 = nodeMap.get(e.targetId);
      if (n1 && n2) {
        const male = n1.type === "male" ? n1 : n2.type === "male" ? n2 : null;
        const female = n1.type === "female" ? n1 : n2.type === "female" ? n2 : null;
        if (male && female && male.id !== female.id) {
          if (male.x !== 0 || female.x !== 0) {
            const isInverted = male.x > female.x;
            return { ...e, inverted: isInverted };
          }
        }
      }
    }
    return e;
  });
}

function applyCanvasUpdate(
  state: PedigreeEditorState,
  prev: CanvasData,
  next: CanvasData,
  pushHistory: boolean,
): PedigreeEditorState {
  const withInverted = autoDetectInvertedCouples(next.nodes, next.edges);
  const updatedEdges = autoDetectConsanguinity(next.nodes, withInverted);
  const nextWithInverted = { ...next, edges: updatedEdges };

  return {
    ...state,
    canvas: nextWithInverted,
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
