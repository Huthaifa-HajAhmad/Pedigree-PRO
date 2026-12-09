import type { LayoutNode } from "./layout-shared";

/**
 * Moves the movable people down so the highest of them sits on the top grid line.
 * Fixed people (pinned, or excluded from this pass) never move. Everyone keeps the same
 * spacing to each other, so rows stay in order. Returns the same array when no movable
 * person is above the line.
 */
export function liftMovableToTop<T extends LayoutNode>(nodes: T[], isFixed: (node: T) => boolean, genGrid: number): T[] {
  let highest = Infinity;
  for (const node of nodes) {
    if (!isFixed(node)) highest = Math.min(highest, node.y);
  }
  if (highest >= genGrid) return nodes;
  const shift = genGrid - highest;
  return nodes.map(node => (isFixed(node) ? node : { ...node, y: node.y + shift }));
}
