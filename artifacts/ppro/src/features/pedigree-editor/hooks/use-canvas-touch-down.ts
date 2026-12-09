import { useCallback } from "react";
import { nodeAtPointer, type CanvasTouchGesture, type CanvasTouchParams } from "./canvas-touch-shared";

/** A finger goes down: starts a pan, or a pinch when a second finger joins, and arms the long-press menu. */
export function useCanvasTouchDown(
  paramsRef: React.MutableRefObject<CanvasTouchParams>,
  gestureRef: React.MutableRefObject<CanvasTouchGesture>,
) {
  return useCallback((e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    e.preventDefault();
    (e.target as Element).setPointerCapture(e.pointerId);

    const g = gestureRef.current;
    g.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    g.startTime = Date.now();
    g.moved = false;
    if (g.longPressTimeout !== null) {
      clearTimeout(g.longPressTimeout);
      g.longPressTimeout = null;
    }

    const pointers = g.pointers;
    if (pointers.size === 1) {
      const p = paramsRef.current;
      g.panStart = { clientX: e.clientX, clientY: e.clientY, vbX: p.viewBox.x, vbY: p.viewBox.y };
      g.pinchStart = null;

      const nid = nodeAtPointer(p, e.clientX, e.clientY);
      if (nid) {
        g.longPressTimeout = setTimeout(() => {
          const pp = paramsRef.current;
          pp.onNodeContextMenu(nid, e.clientX, e.clientY);
          g.longPressTimeout = null;
        }, 500);
      }
    }

    if (pointers.size === 2) {
      const p = paramsRef.current;
      const pts = Array.from(pointers.values());
      const dx = pts[1]!.clientX - pts[0]!.clientX;
      const dy = pts[1]!.clientY - pts[0]!.clientY;
      const dist = Math.hypot(dx, dy);
      g.pinchStart = { dist, vbX: p.viewBox.x, vbY: p.viewBox.y, zoom: p.viewBox.zoom };
      g.panStart = null;

      if (g.longPressTimeout !== null) {
        clearTimeout(g.longPressTimeout);
        g.longPressTimeout = null;
      }
    }
  }, [paramsRef, gestureRef]);
}
