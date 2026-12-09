import { useCallback, useRef } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { useLassoFinish } from "./use-lasso-finish";
import { useLassoMove } from "./use-lasso-move";
import type { Point } from "./use-svg-coords";

type LassoGesture = { startSVG: Point; curSVG: Point } | null;

interface CanvasLassoDeps {
  stateRef: React.MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  lassoRef: React.MutableRefObject<LassoGesture>;
  isLassoingRef: React.MutableRefObject<boolean>;
  lassoRectRef: React.RefObject<SVGRectElement | null>;
  rafRef: React.MutableRefObject<number | null>;
}

/** Drag-a-box selection on the empty canvas, and the box's effect in twin-select and link modes. */
export function useCanvasLasso({
  stateRef, dispatch, svgRef, lassoRef, isLassoingRef, lassoRectRef, rafRef,
}: CanvasLassoDeps) {
  const lassoCTMInverseRef = useRef<DOMMatrix | null>(null);

  const beginLasso = useCallback((coords: Point) => {
    const svg = svgRef.current;
    if (svg) {
      const ctm = svg.getScreenCTM();
      if (ctm) lassoCTMInverseRef.current = ctm.inverse();
    }
    lassoRef.current = { startSVG: coords, curSVG: coords };
    isLassoingRef.current = false;
    dispatch({ type: "SET_STATE", patch: { lassoVisible: false } });
    if (lassoRectRef.current) lassoRectRef.current.style.display = "none";
  }, [dispatch, svgRef, lassoRef, isLassoingRef, lassoRectRef]);

  /** Stops the lasso and hides its box. Does not touch the drag state. */
  const endLasso = useCallback(() => {
    lassoRef.current = null;
    isLassoingRef.current = false;
    lassoCTMInverseRef.current = null;
    dispatch({ type: "SET_STATE", patch: { lassoVisible: false } });
  }, [dispatch, lassoRef, isLassoingRef]);

  const moveLasso = useLassoMove({ dispatch, lassoRef, isLassoingRef, lassoRectRef, rafRef, lassoCTMInverseRef });
  const finishLasso = useLassoFinish({ dispatch, lassoRef, isLassoingRef });

  return { beginLasso, moveLasso, finishLasso, endLasso, lassoCTMInverseRef };
}
