import { useCallback, useRef } from "react";
import type { PedigreeEditorAction } from "@/features/pedigree-editor/context/types";

const RAIL_MIN_X = -400;
const RAIL_MAX_X = 400;

/** Drag the generation rail sideways to move its roman numerals. */
export function useGenerationRailDrag(
  railX: number,
  zoom: number,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const railDraggingRef = useRef(false);
  const railDragStartXRef = useRef(0);
  const railDragStartRailXRef = useRef(44);

  const handleRailPointerDown = useCallback((e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    railDraggingRef.current = true;
    railDragStartXRef.current = e.clientX;
    railDragStartRailXRef.current = railX;
    (e.target as Element).setPointerCapture(e.pointerId);
  }, [railX]);

  const handleRailPointerMove = useCallback((e: React.PointerEvent) => {
    if (!railDraggingRef.current) return;
    e.stopPropagation();
    const dx = (e.clientX - railDragStartXRef.current) * zoom;
    const newRailX = Math.max(RAIL_MIN_X, Math.min(RAIL_MAX_X, railDragStartRailXRef.current + dx));
    dispatch({ type: "SET_STATE", patch: { railX: newRailX } });
  }, [dispatch, zoom]);

  const handleRailPointerUp = useCallback((e: React.PointerEvent) => {
    railDraggingRef.current = false;
    (e.target as Element).releasePointerCapture(e.pointerId);
  }, []);

  return { handleRailPointerDown, handleRailPointerMove, handleRailPointerUp };
}
