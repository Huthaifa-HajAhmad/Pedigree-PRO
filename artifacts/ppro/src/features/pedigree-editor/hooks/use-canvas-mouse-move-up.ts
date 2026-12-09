import { useCallback } from "react";
import type { PendingAnnotationDrag } from "./annotation-drag-shared";
import type { useCanvasAnnotationDrag } from "./use-canvas-annotation-drag";
import type { useCanvasLasso } from "./use-canvas-lasso";
import type { useNodeDrag } from "./use-node-drag";
import type { PedigreeEditorAction, PedigreeEditorState } from "@/features/pedigree-editor/context/types";

interface CanvasMouseMoveUpDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: React.Dispatch<PedigreeEditorAction>;
  rafRef: React.MutableRefObject<number | null>;
  pendingAnnDragRef: React.MutableRefObject<PendingAnnotationDrag | null>;
  justCtrlSelectedNodeIdRef: React.MutableRefObject<string | null>;
  drag: Pick<ReturnType<typeof useNodeDrag>, "moveNodeDrag" | "commitNodeDragHistory" | "clearDragRefs" | "pendingNodeMoveRef">;
  annotationDrag: Pick<ReturnType<typeof useCanvasAnnotationDrag>, "moveAnnotationGesture" | "commitAnnotationDrag">;
  lasso: Pick<ReturnType<typeof useCanvasLasso>, "moveLasso" | "finishLasso" | "endLasso">;
}

/** Mouse move and release over the canvas: drags the people, notes, pan or lasso, and ends each gesture. */
export function useCanvasMouseMoveUp({
  stateRef, dispatch, rafRef, pendingAnnDragRef, justCtrlSelectedNodeIdRef, drag, annotationDrag, lasso,
}: CanvasMouseMoveUpDeps) {
  const { moveNodeDrag, commitNodeDragHistory, clearDragRefs, pendingNodeMoveRef } = drag;
  const { moveAnnotationGesture, commitAnnotationDrag } = annotationDrag;
  const { moveLasso, finishLasso, endLasso } = lasso;

  /** Ends the lasso and any node drag, and hides the lasso box. */
  const clearLassoAndDrag = useCallback(() => {
    endLasso();
    dispatch({ type: "SET_STATE", patch: { dragging: null, isDragging: false, snapRows: [], panning: null, alignGuides: [] } });
    clearDragRefs();
  }, [endLasso, dispatch, clearDragRefs]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (moveAnnotationGesture(e, s)) return;
    if (moveNodeDrag(e)) return;
    if (s.panning) {
      const dx = (e.clientX - s.panning.startX) * s.viewBox.zoom;
      const dy = (e.clientY - s.panning.startY) * s.viewBox.zoom;
      dispatch({ type: "SET_STATE", patch: { viewBox: { ...s.viewBox, x: s.panning.vbX - dx, y: s.panning.vbY - dy, zoom: s.viewBox.zoom } } });
    }
    moveLasso(e);
  }, [stateRef, dispatch, moveAnnotationGesture, moveNodeDrag, moveLasso]);

  const handleMouseUp = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    pendingNodeMoveRef.current?.();
    const s = stateRef.current;

    commitNodeDragHistory(s);
    if (finishLasso(s, clearLassoAndDrag)) return;

    clearLassoAndDrag();
    pendingAnnDragRef.current = null;
    commitAnnotationDrag(s);

    setTimeout(() => {
      justCtrlSelectedNodeIdRef.current = null;
    }, 50);
  }, [stateRef, rafRef, pendingAnnDragRef, justCtrlSelectedNodeIdRef, pendingNodeMoveRef, commitNodeDragHistory, finishLasso, clearLassoAndDrag, commitAnnotationDrag]);

  return { handleMouseMove, handleMouseUp };
}
