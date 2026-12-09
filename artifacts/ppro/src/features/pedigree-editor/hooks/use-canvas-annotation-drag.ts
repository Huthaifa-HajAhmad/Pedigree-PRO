import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import type { PendingAnnotationDrag } from "./annotation-drag-shared";
import { useAnnotationDragMove } from "./use-annotation-drag-move";
import { useAnnotationDragStart } from "./use-annotation-drag-start";
import type { Point } from "./use-svg-coords";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

interface AnnotationDragDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  rafRef: React.MutableRefObject<number | null>;
  pendingAnnDragRef: React.MutableRefObject<PendingAnnotationDrag | null>;
  preDragCanvasRef: React.MutableRefObject<CanvasData | null>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
}

/** Dragging an annotation or its label. Each frame moves the note to the mouse position. */
export function useCanvasAnnotationDrag({
  stateRef, dispatch, rafRef, pendingAnnDragRef, preDragCanvasRef, getSVGCoords,
}: AnnotationDragDeps) {
  const moveDraggedAnnotation = useAnnotationDragMove({ stateRef, dispatch, rafRef, getSVGCoords });
  const startPendingAnnotation = useAnnotationDragStart({ dispatch, pendingAnnDragRef, getSVGCoords });

  /** Handles a mouse move during an annotation press or drag. Returns false when neither is active. */
  const moveAnnotationGesture = useCallback((e: React.MouseEvent, s: PedigreeEditorState): boolean => {
    if (s.annDragging) {
      moveDraggedAnnotation(e, s.annDragging);
      return true;
    }
    const pending = pendingAnnDragRef.current;
    if (!pending) return false;
    startPendingAnnotation(e, pending);
    return true;
  }, [moveDraggedAnnotation, startPendingAnnotation, pendingAnnDragRef]);

  /** Writes the undo entry when an annotation drag ends. */
  const commitAnnotationDrag = useCallback((s: PedigreeEditorState) => {
    if (!s.annDragging) return;
    const preDrag = preDragCanvasRef.current;
    preDragCanvasRef.current = null;
    if (preDrag) {
      dispatch({ type: "SET_STATE", patch: { history: [...s.history.slice(-49), preDrag], future: [] } });
    }
    dispatch({ type: "SET_STATE", patch: { annDragging: null } });
  }, [dispatch, preDragCanvasRef]);

  return { moveAnnotationGesture, commitAnnotationDrag };
}
