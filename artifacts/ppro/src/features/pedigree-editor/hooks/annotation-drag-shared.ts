import type { Point } from "./use-svg-coords";

/** A mouse-down on an annotation. It becomes a drag only after the mouse moves a little. */
export interface PendingAnnotationDrag {
  annId: string;
  startSVG: Point;
  initOffset: Point;
  labelBelowHeight: number;
  stackIndex: number;
}

/** How far (in drawing units) the mouse must move before a press becomes a drag. */
export const DRAG_START_DISTANCE = 3;
