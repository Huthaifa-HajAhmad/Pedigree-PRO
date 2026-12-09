import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { initialDragPositions, stationaryPositions } from "../utils/drag-start";
import type { Point } from "./use-svg-coords";
import type { CanvasData, DragState } from "@/features/pedigree-editor/canvas/types";
import { computeSnapRows } from "@/features/pedigree-editor/utils/helpers";

interface NodeDragStartDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  preDragCanvasRef: React.MutableRefObject<CanvasData | null>;
  justCtrlSelectedNodeIdRef: React.MutableRefObject<string | null>;
  draggingRef: React.MutableRefObject<DragState | null>;
  isDraggingRef: React.MutableRefObject<boolean>;
  dragStartTimeRef: React.MutableRefObject<number>;
  snapTargetsRef: React.MutableRefObject<Record<string, Point>>;
  initialSnapPositionsRef: React.MutableRefObject<Record<string, Point>>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
}

/** Mouse-down on a person: picks who moves, records where they started, and shows the snap rows. */
export function useNodeDragStart({
  stateRef, dispatch, preDragCanvasRef, justCtrlSelectedNodeIdRef, draggingRef, isDraggingRef,
  dragStartTimeRef, snapTargetsRef, initialSnapPositionsRef, getSVGCoords,
}: NodeDragStartDeps) {
  return useCallback((e: React.MouseEvent, nodeId: string) => {
    const s = stateRef.current;
    if (s.isPreviewMode) return;
    if (s.linkMode) return;
    const coords = getSVGCoords(e);
    if (!coords) return;

    const ctrlHeld = e.ctrlKey || e.metaKey;
    const isSelected = s.selectedIds.has(nodeId);

    let movingIds = isSelected ? s.selectedIds : new Set([nodeId]);
    if (!isSelected) {
      if (ctrlHeld) {
        movingIds = new Set(s.selectedIds);
        movingIds.add(nodeId);
        justCtrlSelectedNodeIdRef.current = nodeId;
      } else {
        movingIds = new Set([nodeId]);
        justCtrlSelectedNodeIdRef.current = null;
      }
      dispatch({ type: "SET_STATE", patch: { selectedIds: movingIds } });
    } else {
      justCtrlSelectedNodeIdRef.current = null;
    }
    const rows = computeSnapRows(s.canvas.nodes, movingIds);
    const initialPositions = initialDragPositions(s.canvas, movingIds, ctrlHeld);
    snapTargetsRef.current = stationaryPositions(s.canvas.nodes, initialPositions);
    initialSnapPositionsRef.current = initialPositions;
    preDragCanvasRef.current = {
      nodes: s.canvas.nodes,
      edges: s.canvas.edges,
      annotations: JSON.parse(JSON.stringify(s.canvas.annotations)),
    };
    const d: DragState = { primaryNodeId: nodeId, startSVG: coords, initialPositions };
    draggingRef.current = d;
    isDraggingRef.current = false;
    dragStartTimeRef.current = Date.now();
    dispatch({ type: "SET_STATE", patch: { dragging: d, isDragging: false, snapRows: rows } });
  }, [getSVGCoords, dispatch, stateRef, preDragCanvasRef, justCtrlSelectedNodeIdRef, draggingRef, isDraggingRef,
    dragStartTimeRef, snapTargetsRef, initialSnapPositionsRef]);
}
