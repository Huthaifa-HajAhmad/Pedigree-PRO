import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { moveAnnotation } from "../utils/annotation-drag";
import { DRAG_START_DISTANCE } from "./annotation-drag-shared";
import type { Point } from "./use-svg-coords";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

type AnnotationDrag = NonNullable<PedigreeEditorState["annDragging"]>;

interface AnnotationDragMoveDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  rafRef: React.MutableRefObject<number | null>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
}

/** Moves a note that is already being dragged. Each animation frame places it at the mouse position. */
export function useAnnotationDragMove({ stateRef, dispatch, rafRef, getSVGCoords }: AnnotationDragMoveDeps) {
  return useCallback((e: React.MouseEvent, drag: AnnotationDrag) => {
    if (e.buttons !== undefined && e.buttons !== 1) {
      dispatch({ type: "SET_STATE", patch: { annDragging: null } });
      return;
    }
    const coords = getSVGCoords(e);
    if (!coords) return;
    const dx = coords.x - drag.startSVG.x;
    const dy = coords.y - drag.startSVG.y;
    if (!drag.hasMoved && (Math.abs(dx) < DRAG_START_DISTANCE && Math.abs(dy) < DRAG_START_DISTANCE)) return;
    if (!drag.hasMoved) {
      dispatch({ type: "SET_STATE", patch: { annDragging: { ...drag, hasMoved: true } } });
    }
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const curState = stateRef.current;
      const ad = curState.annDragging;
      if (!ad) return;
      const annId = ad.annId;
      const newOffsetX = ad.initOffset.x + dx;
      const newOffsetY = ad.initOffset.y + dy;
      dispatch({
        type: "UPDATE_CANVAS",
        updater: (prev: CanvasData) => moveAnnotation(prev, annId, newOffsetX, newOffsetY, curState.snapEnabled),
        pushHistory: false,
      });
    });
  }, [stateRef, dispatch, rafRef, getSVGCoords]);
}
