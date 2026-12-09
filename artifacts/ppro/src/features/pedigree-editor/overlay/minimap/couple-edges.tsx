import type { ReactNode } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { EDGE_STROKE, EDGE_SW } from "./edge-style";
import { SHAPE_R } from "./minimap-geometry";

const COUPLE_TYPES = new Set<PedigreeEdge["type"]>(["couple", "consanguinity", "divorced", "separated"]);

/** A plain line between two partners. */
function singleLine(key: string, left: PedigreeNode, right: PedigreeNode) {
  return (
    <line key={key}
      x1={left.x + SHAPE_R} y1={left.y}
      x2={right.x - SHAPE_R} y2={right.y}
      stroke={EDGE_STROKE} strokeWidth={EDGE_SW}
    />
  );
}

/** Two parallel lines between blood relatives (consanguinity). */
function doubleLine(key: string, left: PedigreeNode, right: PedigreeNode) {
  const dx = (right.x - SHAPE_R) - (left.x + SHAPE_R);
  const dy = right.y - left.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ox = (-dy / len) * 3;
  const oy = (dx / len) * 3;
  return (
    <g key={key} stroke={EDGE_STROKE} strokeWidth={EDGE_SW} fill="none">
      <line x1={left.x + SHAPE_R + ox} y1={left.y + oy} x2={right.x - SHAPE_R + ox} y2={right.y + oy} />
      <line x1={left.x + SHAPE_R - ox} y1={left.y - oy} x2={right.x - SHAPE_R - ox} y2={right.y - oy} />
    </g>
  );
}

/**
 * Draws a line for every couple edge whose two people are on the minimap.
 * Also returns a map from each partner to the other, which the family lines need.
 */
export function buildCoupleEdges(edges: PedigreeEdge[], nodeById: Map<string, PedigreeNode>) {
  const elements: ReactNode[] = [];
  const couplePairs = new Map<string, string>();
  for (const e of edges) {
    if (!COUPLE_TYPES.has(e.type)) continue;
    const left = nodeById.get(e.sourceId);
    const right = nodeById.get(e.targetId);
    if (!left || !right) continue;
    elements.push(e.type === "consanguinity" ? doubleLine(e.id, left, right) : singleLine(e.id, left, right));
    couplePairs.set(left.id, right.id);
    couplePairs.set(right.id, left.id);
  }
  return { elements, couplePairs };
}
