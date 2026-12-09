import { useCallback } from "react";
import type { PedigreeEditorAction } from "../context/types";
import type { Point } from "./use-svg-coords";
import type { DragState } from "@/features/pedigree-editor/canvas/types";

interface NodeDragMoveDeps {
  dispatch: (action: PedigreeEditorAction) => void;
  rafRef: React.MutableRefObject<number | null>;
  pendingNodeMoveRef: React.MutableRefObject<(() => void) | null>;
  draggingRef: React.MutableRefObject<DragState | null>;
  isDraggingRef: React.MutableRefObject<boolean>;
  dragStartTimeRef: React.MutableRefObject<number>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
  applyNodeMoveFrame: (d: DragState, dx: number, dy: number) => void;
}

/**
 * True when the drag should stop: the mouse button is no longer held, or the mouse
 * has not moved yet and more than one second has passed since the press.
 */
function isStaleDrag(e: React.MouseEvent, isDragging: boolean, dragStartTime: number): boolean {
  return (e.buttons !== undefined && e.buttons !== 1) || (!isDragging && Date.now() - dragStartTime > 1000);
}

/** Mouse-move while a node drag runs: schedules the move of the people on the next animation frame. */
export function useNodeDragMove({
  dispatch, rafRef, pendingNodeMoveRef, draggingRef, isDraggingRef, dragStartTimeRef,
  getSVGCoords, applyNodeMoveFrame,
}: NodeDragMoveDeps) {
  /** Handles a mouse move while a node drag is active. Returns false when no node drag is running. */
  return useCallback((e: React.MouseEvent): boolean => {
    const d = draggingRef.current;
    if (!d) return false;
    if (isStaleDrag(e, isDraggingRef.current, dragStartTimeRef.current)) {
      draggingRef.current = null;
      isDraggingRef.current = false;
      dispatch({ type: "SET_STATE", patch: { dragging: null, isDragging: false } });
      return true;
    }
    const coords = getSVGCoords(e);
    if (!coords) return true;
    const dx = coords.x - d.startSVG.x;
    const dy = coords.y - d.startSVG.y;
    if (!isDraggingRef.current && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
      isDraggingRef.current = true;
      dispatch({ type: "SET_STATE", patch: { isDragging: true } });
    }
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    const applyMove = () => {
      rafRef.current = null;
      pendingNodeMoveRef.current = null;
      applyNodeMoveFrame(d, dx, dy);
    };
    pendingNodeMoveRef.current = applyMove;
    rafRef.current = requestAnimationFrame(applyMove);
    return true;
  }, [getSVGCoords, dispatch, rafRef, applyNodeMoveFrame, draggingRef, isDraggingRef, dragStartTimeRef, pendingNodeMoveRef]);
}
