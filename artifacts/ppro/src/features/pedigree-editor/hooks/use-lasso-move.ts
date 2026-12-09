import { useCallback } from "react";
import type { PedigreeEditorAction } from "../context/types";
import type { Point } from "./use-svg-coords";

type LassoGesture = { startSVG: Point; curSVG: Point } | null;

interface LassoMoveDeps {
  dispatch: (action: PedigreeEditorAction) => void;
  lassoRef: React.MutableRefObject<LassoGesture>;
  isLassoingRef: React.MutableRefObject<boolean>;
  lassoRectRef: React.RefObject<SVGRectElement | null>;
  rafRef: React.MutableRefObject<number | null>;
  lassoCTMInverseRef: React.MutableRefObject<DOMMatrix | null>;
}

/** Follows the mouse while a lasso is drawn. Shows the box once the mouse has moved a little. */
export function useLassoMove({
  dispatch, lassoRef, isLassoingRef, lassoRectRef, rafRef, lassoCTMInverseRef,
}: LassoMoveDeps) {
  return useCallback((e: React.MouseEvent) => {
    const lasso = lassoRef.current;
    if (!lasso) return;
    const ctmInv = lassoCTMInverseRef.current;
    if (!ctmInv) return;
    const coords = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctmInv);
    lasso.curSVG = { x: coords.x, y: coords.y };
    const ldx = coords.x - lasso.startSVG.x;
    const ldy = coords.y - lasso.startSVG.y;
    if (!isLassoingRef.current && (Math.abs(ldx) > 6 || Math.abs(ldy) > 6)) {
      isLassoingRef.current = true;
      dispatch({ type: "SET_STATE", patch: { lassoVisible: true } });
    }
    if (isLassoingRef.current && lassoRectRef.current) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!lassoRectRef.current || !lassoRef.current) return;
        const { startSVG, curSVG } = lassoRef.current;
        const rect = lassoRectRef.current;
        rect.setAttribute("x", String(Math.min(startSVG.x, curSVG.x)));
        rect.setAttribute("y", String(Math.min(startSVG.y, curSVG.y)));
        rect.setAttribute("width", String(Math.abs(curSVG.x - startSVG.x)));
        rect.setAttribute("height", String(Math.abs(curSVG.y - startSVG.y)));
      });
    }
  }, [dispatch, lassoRef, isLassoingRef, lassoRectRef, rafRef, lassoCTMInverseRef]);
}
