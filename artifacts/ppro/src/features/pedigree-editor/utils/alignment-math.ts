import type { CanvasData, PedigreeAnnotation, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { buildAdjacency } from "@/lib/layout-shared";
import { collectSubtree } from "@/lib/layout-subtree";

type Axis = "x" | "y";

/** Copies the people and notes that are about to move, so the canvas it came from is never changed. */
function cloneForMove(p: CanvasData) {
  return {
    nodes: p.nodes.map((n) => ({ ...n })),
    annotations: p.annotations?.map((a) => ({ ...a })) || [],
  };
}

/** Moves the people in `members`, and the notes that hang from them, by `delta` along one axis. Mutates the arrays given. */
function shiftMembers(
  nodes: PedigreeNode[], annotations: PedigreeAnnotation[], members: Set<string>, axis: Axis, delta: number,
) {
  nodes.forEach((n) => {
    if (members.has(n.id)) n[axis] += delta;
  });
  annotations.forEach((a) => {
    if (a.nodeId && members.has(a.nodeId)) {
      if (axis === "x" && a.x !== undefined) a.x += delta;
      if (axis === "y" && a.y !== undefined) a.y += delta;
    }
  });
}

/** The average position of a group of people on one axis. */
function averageOf(nodes: PedigreeNode[], axis: Axis): number {
  return nodes.reduce((sum, n) => sum + n[axis], 0) / nodes.length;
}

/** Collects the people reachable from `start` through edges, in breadth-first order. Marks them in `visited`. */
function connectedIds(start: string, adj: Map<string, string[]>, visited: Set<string>): string[] {
  const comp: string[] = [];
  const queue = [start];
  visited.add(start);
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head]!;
    head++;
    comp.push(curr);
    for (const neighbor of adj.get(curr) || []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return comp;
}

/** Maps each person to the group of people it is connected to through edges (its family). */
function familyGroupOf(p: CanvasData): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const n of p.nodes) adj.set(n.id, []);
  for (const e of p.edges) {
    if (adj.has(e.sourceId) && adj.has(e.targetId)) {
      adj.get(e.sourceId)!.push(e.targetId);
      adj.get(e.targetId)!.push(e.sourceId);
    }
  }
  const visited = new Set<string>();
  const groupOf = new Map<string, string[]>();
  for (const n of p.nodes) {
    if (visited.has(n.id)) continue;
    const comp = connectedIds(n.id, adj, visited);
    comp.forEach((id) => groupOf.set(id, comp));
  }
  return groupOf;
}

/** The selected people, grouped by the family they belong to. */
function selectedByFamily(p: CanvasData, selectedNodes: PedigreeNode[]): Map<string[], PedigreeNode[]> {
  const groupOf = familyGroupOf(p);
  const grouped = new Map<string[], PedigreeNode[]>();
  for (const node of selectedNodes) {
    const comp = groupOf.get(node.id) || [node.id];
    const members = grouped.get(comp);
    if (members) members.push(node);
    else grouped.set(comp, [node]);
  }
  return grouped;
}

/**
 * Aligns the selected people on one axis. When they come from several families, each family
 * moves as one block to the average, so people keep their place within the family.
 */
export function alignNodes(p: CanvasData, ids: Set<string>, axis: Axis): CanvasData {
  const selectedNodes = p.nodes.filter((n) => ids.has(n.id));
  const avg = averageOf(selectedNodes, axis);
  const families = selectedByFamily(p, selectedNodes);
  if (families.size <= 1) {
    return { ...p, nodes: p.nodes.map((n) => (ids.has(n.id) ? { ...n, [axis]: avg } : n)) };
  }
  const { nodes, annotations } = cloneForMove(p);
  for (const [comp, selNodes] of families) {
    shiftMembers(nodes, annotations, new Set(comp), axis, avg - averageOf(selNodes, axis));
  }
  return { ...p, nodes, annotations };
}

/** The lowest, highest and middle position of one family on an axis. */
function familySpan(p: CanvasData, comp: string[], axis: Axis) {
  const members = new Set(comp);
  const values = p.nodes.filter((n) => members.has(n.id)).map((n) => n[axis]);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  return { comp, minVal, maxVal, width: maxVal - minVal, center: (minVal + maxVal) / 2 };
}

/** Spreads several families evenly along an axis. The first and last families stay where they are. */
function spreadFamilies(p: CanvasData, families: Map<string[], PedigreeNode[]>, axis: Axis): CanvasData {
  const spans = [...families.keys()].map((comp) => familySpan(p, comp, axis)).sort((a, b) => a.center - b.center);
  const m = spans.length;
  const first = spans[0]!;
  const last = spans[m - 1]!;
  const totalWidth = last.maxVal - first.minVal;
  const sumSpans = spans.reduce((sum, f) => sum + f.width, 0);
  const gap = (totalWidth - sumSpans) / (m - 1);

  const { nodes, annotations } = cloneForMove(p);
  let prevTargetMax = first.maxVal;
  for (let i = 1; i < m - 1; i++) {
    const fam = spans[i]!;
    const targetMin = prevTargetMax + gap;
    shiftMembers(nodes, annotations, new Set(fam.comp), axis, targetMin - fam.minVal);
    prevTargetMax = targetMin + fam.width;
  }
  return { ...p, nodes, annotations };
}

/** Groups people that sit within `tolerance` of each other on an axis into rows (or columns). */
function groupIntoBands(sortedNodes: PedigreeNode[], axis: Axis, tolerance: number): PedigreeNode[][] {
  const bands: PedigreeNode[][] = [];
  for (const n of sortedNodes) {
    const band = bands.find((b) => Math.abs(b[0]![axis] - n[axis]) < tolerance);
    if (band) band.push(n);
    else bands.push([n]);
  }
  return bands;
}

/** Moves each band so the bands are evenly spaced, keeping every person's family with it. */
function spreadBands(p: CanvasData, bands: PedigreeNode[][], axis: Axis): CanvasData {
  const m = bands.length;
  const adj = buildAdjacency(p.nodes, p.edges);
  const firstCoord = averageOf(bands[0]!, axis);
  const totalSpan = averageOf(bands[m - 1]!, axis) - firstCoord;
  const interval = totalSpan / (m - 1);

  const { nodes, annotations } = cloneForMove(p);
  for (let i = 0; i < m; i++) {
    const band = bands[i]!;
    const delta = firstCoord + i * interval - averageOf(band, axis);
    const otherBands = new Set<string>();
    for (let j = 0; j < m; j++) {
      if (i !== j) bands[j]!.forEach((node) => otherBands.add(node.id));
    }
    band.forEach((node) => {
      const subtree = collectSubtree(node.id, adj, new Set(otherBands), { anchorMarriedIn: true });
      for (const item of otherBands) subtree.delete(item);
      shiftMembers(nodes, annotations, subtree, axis, delta);
    });
  }
  return { ...p, nodes, annotations };
}

/**
 * Spaces the selected people evenly on one axis. With several families, the families are spread out.
 * Otherwise the people are grouped into rows (or columns) and those are spaced out.
 */
export function distributeNodes(p: CanvasData, ids: Set<string>, axis: Axis): CanvasData {
  const selectedNodes = p.nodes.filter((n) => ids.has(n.id));
  const families = selectedByFamily(p, selectedNodes);
  if (families.size > 1) return spreadFamilies(p, families, axis);

  const tolerance = axis === "y" ? 60 : 50;
  const sortedNodes = [...selectedNodes].sort((a, b) => a[axis] - b[axis]);
  const bands = groupIntoBands(sortedNodes, axis, tolerance);
  if (bands.length < 3) return p;
  const totalSpan = averageOf(bands[bands.length - 1]!, axis) - averageOf(bands[0]!, axis);
  if (Math.abs(totalSpan) < 1) return p;
  return spreadBands(p, bands, axis);
}
