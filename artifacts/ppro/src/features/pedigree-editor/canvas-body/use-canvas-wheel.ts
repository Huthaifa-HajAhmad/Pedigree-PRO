import { useEffect, type RefObject } from "react";

/**
 * Sends wheel and pinch input over the canvas to the editor's zoom handler.
 * Wheel events outside the canvas are left alone, so the page keeps its normal zoom there.
 */
export function useCanvasWheel(
  svgRef: RefObject<SVGSVGElement | null>,
  handleWheel: (e: React.WheelEvent) => void,
) {
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const handler = (e: WheelEvent) => {
      // Only the canvas itself takes over wheel and pinch input. Elsewhere the page keeps its normal zoom.
      if (!svgEl.contains(e.target as Node)) return;
      e.preventDefault();
      handleWheel(e as unknown as React.WheelEvent);
    };
    document.addEventListener("wheel", handler, { passive: false });
    return () => document.removeEventListener("wheel", handler);
  }, [handleWheel]);
}
