import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";

type Point = { x: number; y: number };

/** The people whose symbols touch the box dragged out between two corners. */
export function nodesInLassoBox(nodes: PedigreeNode[], start: Point, cur: Point): PedigreeNode[] {
  const x1 = Math.min(start.x, cur.x), x2 = Math.max(start.x, cur.x);
  const y1 = Math.min(start.y, cur.y), y2 = Math.max(start.y, cur.y);
  const half = NODE_SIZE / 2;
  return nodes.filter(n => n.x + half >= x1 && n.x - half <= x2 && n.y + half >= y1 && n.y - half <= y2);
}
