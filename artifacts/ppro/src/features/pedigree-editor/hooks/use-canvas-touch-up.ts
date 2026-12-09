import { useCallback } from "react";
import { nodeAtPointer, type CanvasTouchGesture, type CanvasTouchParams } from "./canvas-touch-shared";

/** A quick tap on a person selects it. A second tap on the same person within half a second is a double tap. */
function registerTap(g: CanvasTouchGesture, p: CanvasTouchParams, nid: string | null) {
  const timeSinceLastTap = Date.now() - g.lastTapTime;
  if (timeSinceLastTap < 500 && nid && g.lastTapNodeId === nid) {
    p.onNodeDoubleTap(nid);
    g.lastTapTime = 0;
    g.lastTapNodeId = null;
  } else {
    if (nid) {
      p.onNodeTap(nid);
    }
    g.lastTapTime = nid ? Date.now() : 0;
    g.lastTapNodeId = nid;
  }
}

/** A finger lifts: ends the long press, handles a tap if the finger did not move, and clears the gesture. */
export function useCanvasTouchUp(
  paramsRef: React.MutableRefObject<CanvasTouchParams>,
  gestureRef: React.MutableRefObject<CanvasTouchGesture>,
) {
  return useCallback((e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    const g = gestureRef.current;
    g.pointers.delete(e.pointerId);

    if (g.longPressTimeout !== null) {
      clearTimeout(g.longPressTimeout);
      g.longPressTimeout = null;
    }

    if (g.pointers.size === 0 && !g.moved) {
      const p = paramsRef.current;
      const nid = nodeAtPointer(p, e.clientX, e.clientY);
      const elapsed = Date.now() - g.startTime;

      if (elapsed < 300) {
        e.preventDefault();
        registerTap(g, p, nid);
      }
    }

    g.panStart = null;
    g.pinchStart = null;
  }, [paramsRef, gestureRef]);
}
