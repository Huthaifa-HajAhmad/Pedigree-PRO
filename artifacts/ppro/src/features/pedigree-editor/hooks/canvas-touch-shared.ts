import type { Dispatch, SetStateAction } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";

export interface CanvasTouchParams {
  getSVGCoords: (e: { clientX: number; clientY: number }) => { x: number; y: number } | null;
  setViewBox: Dispatch<SetStateAction<{ x: number; y: number; zoom: number }>>;
  viewBox: { x: number; y: number; zoom: number };
  W: number;
  H: number;
  canvasNodes: PedigreeNode[];
  onNodeTap: (nodeId: string) => void;
  onNodeDoubleTap: (nodeId: string) => void;
  onNodeContextMenu: (nodeId: string, clientX: number, clientY: number) => void;
}

/** The state of the touch gesture in progress. One object is kept for the whole canvas, and its fields change in place. */
export interface CanvasTouchGesture {
  pointers: Map<number, { clientX: number; clientY: number }>;
  pinchStart: { dist: number; vbX: number; vbY: number; zoom: number } | null;
  panStart: { clientX: number; clientY: number; vbX: number; vbY: number } | null;
  longPressTimeout: ReturnType<typeof setTimeout> | null;
  lastTapTime: number;
  lastTapNodeId: string | null;
  moved: boolean;
  startTime: number;
}

/** Returns the id of the person under a touch point, or null when the point is not on a person. */
export function nodeAtPointer(p: CanvasTouchParams, clientX: number, clientY: number): string | null {
  const coords = p.getSVGCoords({ clientX, clientY });
  if (!coords) return null;
  const half = NODE_SIZE / 2 + 4;
  for (const n of p.canvasNodes) {
    if (Math.abs(n.x - coords.x) <= half && Math.abs(n.y - coords.y) <= half) {
      return n.id;
    }
  }
  return null;
}
