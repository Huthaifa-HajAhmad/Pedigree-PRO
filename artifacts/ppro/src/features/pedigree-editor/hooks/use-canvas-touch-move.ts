import { useCallback } from "react";
import type { CanvasTouchGesture, CanvasTouchParams } from "./canvas-touch-shared";

type TouchPoint = { clientX: number; clientY: number };

/** Pans the view while one finger moves. A long press is cancelled once the finger has moved far enough. */
function panWithFinger(
  g: CanvasTouchGesture,
  p: CanvasTouchParams,
  e: React.PointerEvent,
  pan: NonNullable<CanvasTouchGesture["panStart"]>,
) {
  const dx = (e.clientX - pan.clientX) * p.viewBox.zoom;
  const dy = (e.clientY - pan.clientY) * p.viewBox.zoom;
  if (g.longPressTimeout !== null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
    clearTimeout(g.longPressTimeout);
    g.longPressTimeout = null;
  }
  g.moved = g.moved || Math.abs(dx) > 3 || Math.abs(dy) > 3;
  p.setViewBox({ x: pan.vbX - dx, y: pan.vbY - dy, zoom: p.viewBox.zoom });
}

/**
 * The view for a two-finger pinch. The zoom follows the change in finger spread,
 * and the drawing point between the fingers stays under them.
 */
function pinchViewBox(
  start: NonNullable<CanvasTouchGesture["pinchStart"]>,
  pts: TouchPoint[],
  W: number,
  H: number,
) {
  const cx = (pts[0]!.clientX + pts[1]!.clientX) / 2;
  const cy = (pts[0]!.clientY + pts[1]!.clientY) / 2;
  const dx = pts[1]!.clientX - pts[0]!.clientX;
  const dy = pts[1]!.clientY - pts[0]!.clientY;
  const newDist = Math.hypot(dx, dy);
  const scale = newDist / start.dist;
  const newZoom = Math.min(4, Math.max(0.25, start.zoom * scale));

  const vbAtStartW = W * start.zoom;
  const vbAtStartH = H * start.zoom;
  const newVbW = W * newZoom;
  const newVbH = H * newZoom;
  const fx = cx / window.innerWidth;
  const fy = cy / window.innerHeight;
  const cxWorld = start.vbX + fx * vbAtStartW;
  const cyWorld = start.vbY + fy * vbAtStartH;

  return {
    x: cxWorld - fx * newVbW,
    y: cyWorld - fy * newVbH,
    zoom: newZoom,
  };
}

/** A finger moves: pans with one finger, pinch-zooms with two. */
export function useCanvasTouchMove(
  paramsRef: React.MutableRefObject<CanvasTouchParams>,
  gestureRef: React.MutableRefObject<CanvasTouchGesture>,
) {
  return useCallback((e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    const g = gestureRef.current;
    if (!g.pointers.has(e.pointerId)) return;
    e.preventDefault();

    g.pointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    const p = paramsRef.current;

    if (g.pointers.size === 1 && g.panStart) {
      panWithFinger(g, p, e, g.panStart);
    }

    if (g.pointers.size === 2 && g.pinchStart) {
      p.setViewBox(pinchViewBox(g.pinchStart, Array.from(g.pointers.values()), p.W, p.H));
    }
  }, [paramsRef, gestureRef]);
}
