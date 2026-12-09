import { useCallback } from "react";
import type { Point } from "./use-svg-coords";
import type { PedigreeEditorAction, PedigreeEditorState } from "@/features/pedigree-editor/context/types";

/** True when the press landed on the canvas itself or on its background rectangle, not on a person, note or rail. */
function isCanvasBackground(target: EventTarget, svg: SVGSVGElement | null): boolean {
  return target === svg || (target instanceof SVGElement && target.getAttribute("data-canvas-background") === "true");
}

interface CanvasBackgroundPressDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: React.Dispatch<PedigreeEditorAction>;
  svgRef: React.RefObject<SVGSVGElement | null>;
  spaceHeldRef: React.MutableRefObject<boolean>;
  getSVGCoords: (e: { clientX: number; clientY: number }) => Point | null;
  beginLasso: (coords: Point) => void;
}

/** A press on the empty canvas: middle, right, Alt or Space starts a pan, and a left press clears the selection and starts a lasso. */
export function useCanvasBackgroundPress({ stateRef, dispatch, svgRef, spaceHeldRef, getSVGCoords, beginLasso }: CanvasBackgroundPressDeps) {
  return useCallback((e: React.MouseEvent) => {
    const s = stateRef.current;
    if (!isCanvasBackground(e.target, svgRef.current)) return;

    if (e.button === 1 || e.button === 2 || e.altKey || spaceHeldRef.current) {
      e.preventDefault();
      dispatch({
        type: "SET_STATE",
        patch: { panning: { startX: e.clientX, startY: e.clientY, vbX: s.viewBox.x, vbY: s.viewBox.y } },
      });
      return;
    }
    if (s.isPreviewMode) return;

    // Clear selection on background left click (closes properties panels)
    if (e.button === 0) {
      dispatch({ type: "SET_STATE", patch: { selectedIds: new Set(), selectedAnnotationId: null } });
    }

    const coords = getSVGCoords(e);
    if (!coords) return;
    beginLasso(coords);
  }, [getSVGCoords, stateRef, dispatch, svgRef, spaceHeldRef, beginLasso]);
}
