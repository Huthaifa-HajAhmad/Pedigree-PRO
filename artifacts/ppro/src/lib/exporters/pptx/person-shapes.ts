import type { ExportNode } from "../types";
import type { PersonPositions, SlideFrame } from "./slide-frame";
import { addPersonBody, addPersonMarks } from "./person-symbols";
import { addPersonLabel } from "./person-labels";

// Draws every person: symbol, marks, then label. Returns each person's slide position for the lines and annotations.
export function addPersonShapes(
  frame: SlideFrame,
  nodes: ExportNode[],
  offsets: Map<string, number>,
  labelShifts: Map<string, number>,
): PersonPositions {
  const positions: PersonPositions = new Map();
  for (const n of nodes) {
    const { x: px, y: py } = frame.toSlide(n.x, n.y + (offsets.get(n.id) ?? 0));
    positions.set(n.id, { px, py });

    const nodeS = n.stillbirth ? frame.nodeSize * 0.65 : frame.nodeSize;
    addPersonBody(frame, n, px, py, nodeS);
    addPersonMarks(frame, n, px, py, nodeS);
    addPersonLabel(frame, n, px, py, labelShifts.get(n.id) ?? 0);
  }
  return positions;
}
