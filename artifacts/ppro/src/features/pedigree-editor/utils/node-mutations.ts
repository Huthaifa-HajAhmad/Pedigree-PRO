import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE, NODE_GAP, GEN_GRID } from "@/features/pedigree-editor/canvas/types";

const CANVAS_W = 1400;
const CANVAS_H = 900;

export type NodeFlag = "affected" | "carrier" | "deceased" | "proband" | "stillbirth";

/** The first free spot for a new person: a slot on the lowest visible row, or below everyone when no slot is free. */
export function findFreeSpot(nodes: PedigreeNode[], viewBox: { x: number; y: number; zoom: number }): { x: number; y: number } {
  const vbW = CANVAS_W * viewBox.zoom, vbH = CANVAS_H * viewBox.zoom;
  if (!nodes.length) return { x: viewBox.x + vbW / 2, y: viewBox.y + vbH / 2 };
  const visible = nodes.filter((n) => n.y >= viewBox.y - NODE_SIZE && n.y <= viewBox.y + vbH + NODE_SIZE);
  const rows = Math.round(Math.max(...visible.map((n) => n.y)) / GEN_GRID) * GEN_GRID;
  const rx = Math.max(...nodes.filter((n) => Math.abs(n.y - rows) < NODE_GAP / 2).map((n) => n.x), viewBox.x) + NODE_GAP;
  for (let ro = 0; ro <= 3; ro++) {
    for (let co = 0; co < 12; co++) {
      const cx = rx + co * NODE_GAP, cy = rows + ro * GEN_GRID;
      if (nodes.every((n) => Math.hypot(n.x - cx, n.y - cy) >= NODE_GAP)) return { x: cx, y: cy };
    }
  }
  return { x: viewBox.x + vbW / 2, y: Math.max(...nodes.map((n) => n.y)) + GEN_GRID };
}

/** Flips a flag on the targeted people, using the clicked person's current value. A stillbirth is also deceased. */
export function withToggledFlag(p: CanvasData, clickedId: string, flag: NodeFlag, targets: Set<string>): CanvasData {
  const clicked = p.nodes.find((n) => n.id === clickedId);
  if (!clicked) return p;
  const nextVal = !clicked[flag];
  return {
    ...p,
    nodes: p.nodes.map((n) => {
      if (!targets.has(n.id)) return n;
      const updated = { ...n, [flag]: nextVal };
      if (flag === "stillbirth" && nextVal) updated.deceased = true;
      return updated;
    }),
  };
}

/** Changes the type of the targeted people. People with children keep their type for the types that cannot have children. */
export function withNodeType(p: CanvasData, targets: Set<string>, type: PedigreeNode["type"]): CanvasData {
  return {
    ...p,
    nodes: p.nodes.map((n) => {
      if (!targets.has(n.id)) return n;
      const hasChildren = p.edges.some((e) => e.type === "parent-child" && e.sourceId === n.id);
      if ((type === "pregnancy" || type === "sab" || type === "unknown") && hasChildren) return n;
      return { ...n, type };
    }),
  };
}

/** Sets the colour of the targeted people. */
export function withNodeColor(p: CanvasData, targets: Set<string>, color: string | undefined): CanvasData {
  return { ...p, nodes: p.nodes.map((n) => (targets.has(n.id) ? { ...n, color } : n)) };
}

/** Removes people, their edges and their notes. Only nodes, edges and annotations are kept on the result. */
export function withoutNodes(p: CanvasData, ids: Set<string>): CanvasData {
  return {
    nodes: p.nodes.filter((n) => !ids.has(n.id)),
    edges: p.edges.filter((e) => !ids.has(e.sourceId) && !ids.has(e.targetId)),
    annotations: p.annotations.filter((a) => !ids.has(a.nodeId)),
  };
}

/** Merges the given fields into one person. */
export function withNodeFields(p: CanvasData, id: string, fields: Partial<PedigreeNode>): CanvasData {
  return { ...p, nodes: p.nodes.map((n) => (n.id === id ? { ...n, ...fields } : n)) };
}

/** Merges the same fields, or fields computed per person, into every selected person. */
export function withBulkFields(
  p: CanvasData,
  ids: Set<string>,
  fields: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>),
): CanvasData {
  return {
    ...p,
    nodes: p.nodes.map((n) => {
      if (!ids.has(n.id)) return n;
      const updatesObj = typeof fields === "function" ? fields(n) : fields;
      return { ...n, ...updatesObj };
    }),
  };
}
