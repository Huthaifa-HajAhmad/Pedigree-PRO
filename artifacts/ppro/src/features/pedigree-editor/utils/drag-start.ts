import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type Point = { x: number; y: number };

export const PARTNER_EDGE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

/** Partners of the dragged people who are not dragged themselves. */
function partnerIdsOf(canvas: CanvasData, movingIds: Set<string>): string[] {
  const partnerIds: string[] = [];
  for (const mid of movingIds) {
    const couple = canvas.edges.find(e =>
      PARTNER_EDGE_TYPES.has(e.type) && (e.sourceId === mid || e.targetId === mid),
    );
    if (couple) {
      const pid = couple.sourceId === mid ? couple.targetId : couple.sourceId;
      if (!movingIds.has(pid) && !partnerIds.includes(pid)) partnerIds.push(pid);
    }
  }
  return partnerIds;
}

/** Parents of the dragged people who are not dragged themselves. */
function parentIdsOf(canvas: CanvasData, movingIds: Set<string>): string[] {
  const parentIds: string[] = [];
  for (const mid of movingIds) {
    for (const e of canvas.edges) {
      if (e.type === "parent-child" && e.targetId === mid && !movingIds.has(e.sourceId) && !parentIds.includes(e.sourceId)) {
        parentIds.push(e.sourceId);
      }
    }
  }
  return parentIds;
}

/**
 * Start positions of everyone who moves in a drag. A Ctrl-drag moves only the
 * selection. Any other drag also moves partners and parents of those people.
 */
export function initialDragPositions(
  canvas: CanvasData,
  movingIds: Set<string>,
  ctrlHeld: boolean,
): Record<string, Point> {
  const positions: Record<string, Point> = {};
  for (const n of canvas.nodes) {
    if (movingIds.has(n.id)) positions[n.id] = { x: n.x, y: n.y };
  }
  if (ctrlHeld) return positions;
  for (const id of [...partnerIdsOf(canvas, movingIds), ...parentIdsOf(canvas, movingIds)]) {
    const node = canvas.nodes.find(n => n.id === id);
    if (node) positions[id] = { x: node.x, y: node.y };
  }
  return positions;
}

/** Positions of the people who stay put. Snapping lines up against these. */
export function stationaryPositions(nodes: PedigreeNode[], movingPositions: Record<string, Point>): Record<string, Point> {
  const targets: Record<string, Point> = {};
  for (const n of nodes) {
    if (!(n.id in movingPositions)) targets[n.id] = { x: n.x, y: n.y };
  }
  return targets;
}
