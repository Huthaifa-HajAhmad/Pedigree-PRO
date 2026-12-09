import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { makeSpaceAtX } from "@/lib/layout-insert";
import { resolveEditLayoutConfig, layoutAfterEdit, pinnedConflictAtX, firstOpenPairX, type EditLayoutConfig } from "./layout-edit";
import { NEW_PERSON_DEFAULTS } from "./new-person";
import { oppositeType, partnerInsertion } from "./partner-slot";
import { addChildNode } from "./child-placement";

export type RelativeKind = "child" | "partner" | "parents" | "sibling";

/** Adds a partner beside a person, with a couple link between them. */
function addPartnerNode(
  p: CanvasData,
  source: PedigreeNode,
  nid: string,
  now: number,
  cfg: EditLayoutConfig,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const { insertX, gap } = partnerInsertion(p, source, cfg.nodeGap);
  const pinnedConflict = pinnedConflictAtX(p.nodes, insertX);
  if (pinnedConflict) return pinnedConflict;
  const shiftedNodes = makeSpaceAtX(p.nodes, insertX, gap);
  const newPerson = { id: nid, type: oppositeType(source.type), ...NEW_PERSON_DEFAULTS, x: insertX, y: source.y };
  const allNodes = [...shiftedNodes, newPerson];
  const allEdges: PedigreeEdge[] = [...p.edges, { id: `e${now}`, type: "couple", sourceId: source.id, targetId: nid }];
  const resolved = layoutAfterEdit(allNodes, allEdges, undefined, cfg, base.crossingMinimizationSweeps);
  if (!resolved.ok) return resolved;
  return { ...p, nodes: resolved.nodes, edges: allEdges };
}

/** Adds a new father and mother above a person, then moves the whole canvas down if needed. */
function addParentsNode(
  p: CanvasData,
  source: PedigreeNode,
  now: number,
  cfg: EditLayoutConfig,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const fid = `n${now}`;
  const mid = `n${now + 1}`;
  const ny = source.y - cfg.genGrid;
  const fatherStartX = Math.max(cfg.genGrid, source.x - cfg.nodeGap / 2);
  const rowNodes = p.nodes.filter(n => Math.abs(n.y - ny) < 10);
  const fatherX = firstOpenPairX(rowNodes, fatherStartX, cfg.nodeGap);
  const motherX = fatherX + cfg.nodeGap;

  const newParents: PedigreeNode[] = [
    { id: fid, type: "male", ...NEW_PERSON_DEFAULTS, x: fatherX, y: ny },
    { id: mid, type: "female", ...NEW_PERSON_DEFAULTS, x: motherX, y: ny },
  ];
  const newEdges: PedigreeEdge[] = [
    { id: `e${now}`, type: "couple", sourceId: fid, targetId: mid },
    { id: `e${now + 1}`, type: "parent-child", sourceId: fid, targetId: source.id },
    { id: `e${now + 2}`, type: "parent-child", sourceId: mid, targetId: source.id },
  ];
  const allNodes = [...p.nodes, ...newParents];
  const allEdges = [...p.edges, ...newEdges];
  const exclude = new Set(p.nodes.map(n => n.id));
  const layout = layoutAfterEdit(allNodes, allEdges, exclude, cfg, base.crossingMinimizationSweeps);
  if (!layout.ok) return layout;

  let final = layout.nodes;
  const minY = final.reduce((min, n) => Math.min(min, n.y), Infinity);
  if (minY < cfg.genGrid) {
    if (p.nodes.some(node => node.pinned)) {
      return { ok: false, reason: "pinned_conflict", nodeIds: p.nodes.filter(node => node.pinned).map(node => node.id) };
    }
    const shiftY = cfg.genGrid - minY;
    final = final.map(n => ({ ...n, y: n.y + shiftY }));
  }
  return { ...p, nodes: final, edges: allEdges };
}

/**
 * Adds a new relative next to the selected person. `nid` and `now` are the new
 * person's id and timestamp, so the ids of the new edges line up with them.
 */
export function addRelativeNode(
  p: CanvasData,
  rel: RelativeKind,
  sourceId: string,
  nid: string,
  now: number,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const source = p.nodes.find(n => n.id === sourceId);
  if (!source) return p;
  if ((rel === "child" || rel === "partner") && source.type === "unknown") return p;
  const cfg = resolveEditLayoutConfig(p, base);
  if (rel === "child") return addChildNode(p, source, nid, now, base);
  if (rel === "partner") return addPartnerNode(p, source, nid, now, cfg, base);
  if (rel === "parents") return addParentsNode(p, source, now, cfg, base);
  return p;
}
