import { useCallback, useRef } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { useNodeDragFrame } from "./use-node-drag-frame";
import { useNodeDragMove } from "./use-node-drag-move";
import { useNodeDragStart } from "./use-node-drag-start";
import type { Point } from "./use-svg-coords";
import type { CanvasData, DragState } from "@/features/pedigree-editor/canvas/types";

interface NodeDragDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  rafRef: React.MutableRefObject<number | null>;
  preDragCanvasRef: React.MutableRefObject<CanvasData | null>;
  justCtrlSelectedNodeIdRef: React.MutableRefObject<string | null>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
}

/** Mouse-driven moving of selected people. Also covers the history entry written when a drag ends. */
export function useNodeDrag({
  stateRef, dispatch, rafRef, preDragCanvasRef, justCtrlSelectedNodeIdRef, getSVGCoords,
}: NodeDragDeps) {
  const draggingRef = useRef<DragState | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartTimeRef = useRef<number>(0);
  const snapTargetsRef = useRef<Record<string, Point>>({});
  const initialSnapPositionsRef = useRef<Record<string, Point>>({});
  const lastDragEndTimeRef = useRef(0);
  const pendingNodeMoveRef = useRef<(() => void) | null>(null);

  const handleDragStart = useNodeDragStart({
    stateRef, dispatch, preDragCanvasRef, justCtrlSelectedNodeIdRef, draggingRef, isDraggingRef,
    dragStartTimeRef, snapTargetsRef, initialSnapPositionsRef, getSVGCoords,
  });
  const applyNodeMoveFrame = useNodeDragFrame({ stateRef, dispatch, snapTargetsRef, initialSnapPositionsRef });
  const moveNodeDrag = useNodeDragMove({
    dispatch, rafRef, pendingNodeMoveRef, draggingRef, isDraggingRef, dragStartTimeRef,
    getSVGCoords, applyNodeMoveFrame,
  });

  /** Writes the undo entry for a finished drag. Only runs when the mouse really moved the people. */
  const commitNodeDragHistory = useCallback((s: PedigreeEditorState) => {
    if (!(draggingRef.current && isDraggingRef.current)) return;
    const preDrag = preDragCanvasRef.current;
    preDragCanvasRef.current = null;
    lastDragEndTimeRef.current = Date.now();
    if (preDrag) {
      dispatch({ type: "SET_STATE", patch: { history: [...s.history.slice(-49), preDrag], future: [] } });
    }
  }, [dispatch, preDragCanvasRef]);

  const clearDragRefs = useCallback(() => {
    draggingRef.current = null;
    isDraggingRef.current = false;
  }, []);

  return {
    handleDragStart,
    moveNodeDrag,
    commitNodeDragHistory,
    clearDragRefs,
    pendingNodeMoveRef,
    lastDragEndTimeRef,
  };
}
