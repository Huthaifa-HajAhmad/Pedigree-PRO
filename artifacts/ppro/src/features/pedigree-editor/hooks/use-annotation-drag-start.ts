import { useCallback } from "react";
import type { PedigreeEditorAction } from "../context/types";
import { DRAG_START_DISTANCE, type PendingAnnotationDrag } from "./annotation-drag-shared";
import type { Point } from "./use-svg-coords";

interface AnnotationDragStartDeps {
  dispatch: (action: PedigreeEditorAction) => void;
  pendingAnnDragRef: React.MutableRefObject<PendingAnnotationDrag | null>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
}

/** Turns a pressed annotation into a real drag once the mouse has moved far enough. */
export function useAnnotationDragStart({ dispatch, pendingAnnDragRef, getSVGCoords }: AnnotationDragStartDeps) {
  return useCallback((e: React.MouseEvent, pending: PendingAnnotationDrag) => {
    if (e.buttons !== undefined && e.buttons !== 1) {
      pendingAnnDragRef.current = null;
      return;
    }
    const coords = getSVGCoords(e);
    if (!coords) return;
    const dx = coords.x - pending.startSVG.x;
    const dy = coords.y - pending.startSVG.y;
    if (Math.abs(dx) < DRAG_START_DISTANCE && Math.abs(dy) < DRAG_START_DISTANCE) return;
    dispatch({
      type: "SET_STATE",
      patch: {
        annDragging: {
          annId: pending.annId,
          startSVG: pending.startSVG,
          initOffset: pending.initOffset,
          hasMoved: false,
          labelBelowHeight: pending.labelBelowHeight,
          stackIndex: pending.stackIndex,
        },
      },
    });
    pendingAnnDragRef.current = null;
  }, [dispatch, pendingAnnDragRef, getSVGCoords]);
}
