import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Logical size of the canvas at zoom 1. */
export const CANVAS_WIDTH = 1400;
export const CANVAS_HEIGHT = 900;

export interface ViewBox {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Returns the view after zooming by `factor`, keeping the point under the
 * pointer where it is. Zoom stays between 0.25 and 4.
 */
export function zoomAroundPointer(
  vb: ViewBox,
  factor: number,
  pointer: { px: number; py: number },
  size: { width: number; height: number },
): ViewBox {
  const newZoom = Math.min(4, Math.max(0.25, vb.zoom * factor));
  const vbW = CANVAS_WIDTH * vb.zoom;
  const vbH = CANVAS_HEIGHT * vb.zoom;
  const newVbW = CANVAS_WIDTH * newZoom;
  const newVbH = CANVAS_HEIGHT * newZoom;
  const cx = vb.x + (pointer.px / size.width) * vbW;
  const cy = vb.y + (pointer.py / size.height) * vbH;
  return {
    x: cx - (pointer.px / size.width) * newVbW,
    y: cy - (pointer.py / size.height) * newVbH,
    zoom: newZoom,
  };
}

/**
 * The view that shows all the given people, centred, with some margin. Each
 * person is drawn as a square of `nodeSize`. Needs at least one person.
 */
export function fitViewBox(nodes: PedigreeNode[], nodeSize: number): ViewBox {
  const pad = nodeSize * 0.5;
  const xs = nodes.map(n => n.x);
  const ys = nodes.map(n => n.y);
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad + nodeSize;
  const minY = Math.min(...ys) - pad;
  const maxY = Math.max(...ys) + pad + nodeSize;
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const zoom = Math.max(0.7, Math.min(4.0, Math.max(spanX / (CANVAS_WIDTH * 0.88), spanY / (CANVAS_HEIGHT * 0.88))));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return { x: cx - (CANVAS_WIDTH * zoom) / 2, y: cy - (CANVAS_HEIGHT * zoom) / 2, zoom };
}
