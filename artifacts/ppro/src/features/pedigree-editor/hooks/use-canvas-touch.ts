import { useRef } from "react";
import type { CanvasTouchGesture, CanvasTouchParams } from "./canvas-touch-shared";
import { useCanvasTouchDown } from "./use-canvas-touch-down";
import { useCanvasTouchMove } from "./use-canvas-touch-move";
import { useCanvasTouchUp } from "./use-canvas-touch-up";

/** Touch gestures on the canvas: one finger pans, two fingers pinch-zoom, a long press opens the menu, and taps select. */
export function useCanvasTouch(params: CanvasTouchParams) {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const gestureRef = useRef<CanvasTouchGesture>({
    pointers: new Map(),
    pinchStart: null,
    panStart: null,
    longPressTimeout: null,
    lastTapTime: 0,
    lastTapNodeId: null,
    moved: false,
    startTime: 0,
  });

  const onPointerDown = useCanvasTouchDown(paramsRef, gestureRef);
  const onPointerMove = useCanvasTouchMove(paramsRef, gestureRef);
  const onPointerUp = useCanvasTouchUp(paramsRef, gestureRef);

  return { onPointerDown, onPointerMove, onPointerUp };
}
