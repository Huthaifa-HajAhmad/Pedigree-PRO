import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

// Empty space, in canvas units, left between the existing tree and an appended template.
const GAP_BESIDE_CANVAS = 150;

/**
 * Move a template to the right of the nodes already on the canvas.
 * Its left-most node lands one gap past the right-most existing node.
 * Edges and annotations keep their values; only node positions change.
 */
export function shiftTemplateBesideCanvas(
  canvasNodes: { x: number }[],
  template: CanvasData,
): CanvasData {
  const maxX = canvasNodes.reduce((max, node) => Math.max(max, node.x), 0);
  const minTemplateX = template.nodes.reduce((min, n) => Math.min(min, n.x), Infinity);
  const shiftX = (canvasNodes.length > 0 ? maxX : 0) + GAP_BESIDE_CANVAS - (minTemplateX !== Infinity ? minTemplateX : 0);
  return {
    ...template,
    nodes: template.nodes.map((n) => ({ ...n, x: Math.round(n.x + shiftX) })),
  };
}
