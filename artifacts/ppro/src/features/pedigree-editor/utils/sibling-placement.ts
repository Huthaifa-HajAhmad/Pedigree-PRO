import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { resolveEditLayoutConfig, layoutAfterEdit, liftUnpinnedToTop, type EditLayoutConfig } from "./layout-edit";
import { NEW_PERSON_DEFAULTS } from "./new-person";

export interface SiblingInput {
  id: string;
  type: PedigreeNode["type"];
  dob: string;
  affected?: boolean;
  carrier?: boolean;
  deceased?: boolean;
  proband?: boolean;
  condition?: string;
  notes?: string;
  isSource?: boolean;
}

/** Whole years between the date of birth and today. Empty when unknown or under one. */
function calculateAgeFromDob(dob?: string): string {
  if (!dob) return "";
  const birthDate = new Date(dob);
  if (isNaN(birthDate.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age > 0 ? String(age) : "";
}

function parentIdsFromEdges(edges: PedigreeEdge[]): string[] {
  const ids: string[] = [];
  for (const e of edges) {
    if (e.type === "parent-child" && !ids.includes(e.sourceId)) ids.push(e.sourceId);
  }
  return ids;
}

/** Creates a father and mother for a person who has no parents yet, joined as a couple. */
function createParentPair(source: PedigreeNode, now: number, cfg: EditLayoutConfig): { nodes: PedigreeNode[]; edges: PedigreeEdge[]; ids: string[] } {
  const fid = `n${now}_father`;
  const mid = `n${now}_mother`;
  const parentY = source.y - cfg.genGrid;
  const fatherX = Math.max(cfg.genGrid, source.x - cfg.nodeGap / 2 + 0.01);
  const motherX = Math.max(fatherX + cfg.nodeGap, source.x + cfg.nodeGap / 2 - 0.01);
  return {
    nodes: [
      { id: fid, type: "male", ...NEW_PERSON_DEFAULTS, x: fatherX, y: parentY },
      { id: mid, type: "female", ...NEW_PERSON_DEFAULTS, x: motherX, y: parentY },
    ],
    edges: [{ id: `e${now}_couple`, type: "couple", sourceId: fid, targetId: mid }],
    ids: [fid, mid],
  };
}

/** The child order after the new siblings are added. A source person is replaced by the whole sibling list. */
function orderChildIds(existingChildIds: string[], sourceId: string, siblings: SiblingInput[]): string[] {
  const orderedChildIds = siblings.map(sib => (sib.isSource ? sourceId : sib.id));
  const finalOrder = [...existingChildIds];
  const sourceIndex = existingChildIds.indexOf(sourceId);
  if (sourceIndex !== -1) {
    finalOrder.splice(sourceIndex, 1, ...orderedChildIds);
  } else {
    finalOrder.push(...orderedChildIds);
  }
  return finalOrder;
}

/**
 * Picks an x for a new sibling at `idx` in the child order. It goes between the
 * nearest placed siblings on each side, or next to the one nearest side.
 */
function interpolateSiblingX(
  order: string[],
  currentX: Map<string, number>,
  idx: number,
  fallbackX: number,
  nodeGap: number,
): number {
  if (idx === -1) return fallbackX;
  let leftIdx = -1;
  for (let i = idx - 1; i >= 0; i--) {
    if (currentX.has(order[i]!)) { leftIdx = i; break; }
  }
  let rightIdx = -1;
  for (let i = idx + 1; i < order.length; i++) {
    if (currentX.has(order[i]!)) { rightIdx = i; break; }
  }
  if (leftIdx !== -1 && rightIdx !== -1) {
    const leftX = currentX.get(order[leftIdx]!)!;
    const rightX = currentX.get(order[rightIdx]!)!;
    const ratio = (idx - leftIdx) / (rightIdx - leftIdx);
    return leftX + ratio * (rightX - leftX);
  }
  if (leftIdx !== -1) return currentX.get(order[leftIdx]!)! + (idx - leftIdx) * nodeGap;
  if (rightIdx !== -1) return currentX.get(order[rightIdx]!)! - (rightIdx - idx) * nodeGap;
  return fallbackX;
}

function parentChildEdgesFor(parentIds: string[], childIds: string[], now: number): PedigreeEdge[] {
  const edges: PedigreeEdge[] = [];
  let edgeIndex = 0;
  for (const pid of parentIds) {
    for (const cid of childIds) {
      edges.push({ id: `e_pc_${now}_${pid}_${cid}_${edgeIndex++}`, type: "parent-child", sourceId: pid, targetId: cid });
    }
  }
  return edges;
}

/** Builds the new sibling people, placing each one as the list is walked, so later siblings see earlier ones. */
function buildSiblingNodes(
  entries: SiblingInput[],
  source: PedigreeNode,
  order: string[],
  currentX: Map<string, number>,
  nodeGap: number,
): PedigreeNode[] {
  const newNodes: PedigreeNode[] = [];
  for (const sb of entries) {
    const xVal = interpolateSiblingX(order, currentX, order.indexOf(sb.id), source.x, nodeGap);
    newNodes.push({
      id: sb.id,
      type: sb.type,
      affected: sb.affected ?? false,
      carrier: sb.carrier ?? false,
      deceased: sb.deceased ?? false,
      proband: sb.proband ?? false,
      label: "",
      age: calculateAgeFromDob(sb.dob),
      x: xVal,
      y: source.y,
      dob: sb.dob || undefined,
      condition: sb.condition || undefined,
      notes: sb.notes || undefined,
    });
    currentX.set(sb.id, xVal);
  }
  return newNodes;
}

/**
 * Adds siblings next to a person. If the person has no parents yet, a
 * father and mother are created first. The siblings are laid out, and the
 * whole canvas is re-laid out around them.
 */
export function addSiblingsToFamily(
  p: CanvasData,
  sourceId: string,
  siblings: SiblingInput[],
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const cfg = resolveEditLayoutConfig(p, base);
  const source = p.nodes.find(n => n.id === sourceId);
  if (!source) return p;
  const now = Date.now();

  const existingParentIds = parentIdsFromEdges(p.edges.filter(e => e.type === "parent-child" && e.targetId === sourceId));
  const newPair = existingParentIds.length === 0 ? createParentPair(source, now, cfg) : null;
  const parentIds = newPair ? newPair.ids : existingParentIds;

  const existingChildren = p.nodes
    .filter(n => p.edges.some(e => e.type === "parent-child" && parentIds.includes(e.sourceId) && e.targetId === n.id))
    .sort((a, b) => a.x - b.x);
  const order = orderChildIds(existingChildren.map(n => n.id), sourceId, siblings);
  const currentX = new Map(existingChildren.map(c => [c.id, c.x] as [string, number]));

  const newSiblingEntries = siblings.filter(sib => !sib.isSource);
  const newNodes = buildSiblingNodes(newSiblingEntries, source, order, currentX, cfg.nodeGap);

  const allNodes = [...p.nodes, ...(newPair?.nodes ?? []), ...newNodes];
  const allEdges = [
    ...p.edges.filter(e => !(e.type === "parent-child" && parentIds.includes(e.sourceId))),
    ...(newPair?.edges ?? []),
    ...parentChildEdgesFor(parentIds, order, now),
  ];
  const excludeIds = new Set(newNodes.map(n => n.id));
  const layout = layoutAfterEdit(allNodes, allEdges, excludeIds, cfg, base.crossingMinimizationSweeps);
  if (!layout.ok) return layout;
  const lifted = liftUnpinnedToTop(layout.nodes, cfg.genGrid);
  if (!lifted.ok) return lifted;
  return { ...p, nodes: lifted.nodes, edges: allEdges };
}
