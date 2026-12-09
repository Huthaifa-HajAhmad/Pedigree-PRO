import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";

/** Half the width of a node box. Used to decide whether a node sits inside the visible area. */
export const HALF = NODE_SIZE / 2;

/** Radius of the node shapes drawn on the minimap. */
export const SHAPE_R = 8;

/**
 * The drawing area of the minimap: every node, plus a 60-unit margin on each side.
 * It is never smaller than 100 units in either direction.
 */
export function minimapBounds(nodes: { x: number; y: number }[]) {
  const xs = nodes.length > 0 ? nodes.map((n) => n.x) : [0, 1400];
  const ys = nodes.length > 0 ? nodes.map((n) => n.y) : [0, 900];
  const minX = Math.min(...xs) - 60;
  const maxX = Math.max(...xs) + 60;
  const minY = Math.min(...ys) - 60;
  const maxY = Math.max(...ys) + 60;
  return {
    minX,
    minY,
    W: Math.max(maxX - minX, 100),
    H: Math.max(maxY - minY, 100),
  };
}

/**
 * The box on the minimap that marks the part of the canvas on screen.
 * It wraps the nodes that are on screen. If none are, it falls back to the raw viewport.
 */
export function viewportRect(
  nodes: { x: number; y: number }[],
  viewBox: { x: number; y: number },
  vbW: number,
  vbH: number,
) {
  const visible = nodes.filter(
    (n) =>
      n.x + HALF >= viewBox.x &&
      n.x - HALF <= viewBox.x + vbW &&
      n.y + HALF >= viewBox.y &&
      n.y - HALF <= viewBox.y + vbH,
  );
  if (visible.length === 0) {
    return { x: viewBox.x, y: viewBox.y, w: vbW, h: vbH };
  }
  const x = Math.min(...visible.map((n) => n.x)) - HALF;
  const y = Math.min(...visible.map((n) => n.y)) - HALF;
  return {
    x,
    y,
    w: Math.max(...visible.map((n) => n.x)) - x + NODE_SIZE,
    h: Math.max(...visible.map((n) => n.y)) - y + NODE_SIZE,
  };
}
