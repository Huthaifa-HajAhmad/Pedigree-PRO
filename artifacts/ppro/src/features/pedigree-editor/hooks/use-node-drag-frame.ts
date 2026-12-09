import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { snapDragPositions, dedupeGuides, type AlignGuide } from "../utils/drag-snap";
import { PARTNER_EDGE_TYPES } from "../utils/drag-start";
import type { Point } from "./use-svg-coords";
import type { CanvasData, DragState } from "@/features/pedigree-editor/canvas/types";

interface NodeDragFrameDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  snapTargetsRef: React.MutableRefObject<Record<string, Point>>;
  initialSnapPositionsRef: React.MutableRefObject<Record<string, Point>>;
}

/** Places the dragged people for one animation frame, snapped to nearby people and lines. */
export function useNodeDragFrame({ stateRef, dispatch, snapTargetsRef, initialSnapPositionsRef }: NodeDragFrameDeps) {
  return useCallback((d: DragState, dx: number, dy: number) => {
    const curState = stateRef.current;
    const movingIds = new Set(Object.keys(d.initialPositions));
    const coupleEdges = curState.canvas.edges.filter(e =>
      PARTNER_EDGE_TYPES.has(e.type) && (movingIds.has(e.sourceId) || movingIds.has(e.targetId)),
    );
    const alignGuides: AlignGuide[] = [];
    const targets = snapTargetsRef.current;

    dispatch({
      type: "UPDATE_CANVAS",
      updater: (prev: CanvasData) => {
        const initPn = d.initialPositions[d.primaryNodeId];
        if (!initPn) return prev;
        const result = snapDragPositions({
          prev,
          primaryId: d.primaryNodeId,
          primaryInit: initPn,
          dx,
          dy,
          initialPositions: d.initialPositions,
          coupleEdges,
          targets,
          initSnap: initialSnapPositionsRef.current[d.primaryNodeId],
          snapEnabled: curState.snapEnabled,
          snapRows: curState.snapRows,
        });
        alignGuides.push(...result.guides);
        return { ...prev, nodes: result.nodes };
      },
      pushHistory: false,
    });
    dispatch({ type: "SET_STATE", patch: { alignGuides: dedupeGuides(alignGuides) } });
  }, [stateRef, dispatch, snapTargetsRef, initialSnapPositionsRef]);
}
