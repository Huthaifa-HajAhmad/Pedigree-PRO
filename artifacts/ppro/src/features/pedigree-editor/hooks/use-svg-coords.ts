import { useCallback } from "react";

export type Point = { x: number; y: number };

/** Turns a mouse position on the page into a position on the SVG drawing, so zoom and pan are taken into account. */
export function useSvgCoords(svgRef: React.RefObject<SVGSVGElement | null>) {
  return useCallback((e: { clientX: number; clientY: number }): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const svgPt = pt.matrixTransform(ctm.inverse());
    return { x: svgPt.x, y: svgPt.y };
  }, [svgRef]);
}
