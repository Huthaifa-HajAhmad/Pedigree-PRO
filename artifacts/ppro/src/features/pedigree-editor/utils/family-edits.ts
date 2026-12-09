import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { ROW_TOLERANCE } from "@/lib/layout-rows";
import { resolveEditLayoutConfig, layoutAfterEdit, liftUnpinnedToTop, firstOpenPairX } from "./layout-edit";
import { NEW_PERSON_DEFAULTS } from "./new-person";

type EditResult = CanvasData | LayoutConflict;

/** Adds a new father and mother above a group of people, and makes them their children. */
export function addParentsForGroup(p: CanvasData, nodeIds: string[], base: CanvasConfig): EditResult {
  if (nodeIds.length === 0) return p;
  const cfg = resolveEditLayoutConfig(p, base);
  const now = Date.now();

  const firstNode = p.nodes.find(n => n.id === nodeIds[0]);
  if (!firstNode) return p;
  const ny = firstNode.y - cfg.genGrid;

  const selectedNodes = p.nodes.filter(n => nodeIds.includes(n.id));
  const avgX = selectedNodes.reduce((sum, n) => sum + n.x, 0) / selectedNodes.length;
  const fatherStartX = Math.max(cfg.genGrid, avgX - cfg.nodeGap / 2);
  const rowNodes = p.nodes.filter(n => Math.abs(n.y - ny) < ROW_TOLERANCE);
  const fatherX = firstOpenPairX(rowNodes, fatherStartX, cfg.nodeGap);
  const motherX = fatherX + cfg.nodeGap;

  const fid = `n${now}_father`;
  const mid = `n${now}_mother`;
  const newParents: PedigreeNode[] = [
    { id: fid, type: "male", ...NEW_PERSON_DEFAULTS, x: fatherX, y: ny },
    { id: mid, type: "female", ...NEW_PERSON_DEFAULTS, x: motherX, y: ny },
  ];
  const newEdges: PedigreeEdge[] = [
    { id: `e${now}_couple`, type: "couple" as const, sourceId: fid, targetId: mid },
  ];
  for (let i = 0; i < nodeIds.length; i++) {
    newEdges.push(
      { id: `e${now}_pchild_f_${i}`, type: "parent-child" as const, sourceId: fid, targetId: nodeIds[i]! },
      { id: `e${now}_pchild_m_${i}`, type: "parent-child" as const, sourceId: mid, targetId: nodeIds[i]! },
    );
  }

  const allNodes = [...p.nodes, ...newParents];
  const allEdges = [...p.edges, ...newEdges];
  const exclude = new Set(p.nodes.map(n => n.id));
  const layout = layoutAfterEdit(allNodes, allEdges, exclude, cfg, base.crossingMinimizationSweeps);
  if (!layout.ok) return layout;
  const lifted = liftUnpinnedToTop(layout.nodes, cfg.genGrid);
  if (!lifted.ok) return lifted;
  return { ...p, nodes: lifted.nodes, edges: allEdges };
}

/** Adds a child below a couple. The child sits between the two parents. */
export function addCoupleAndChild(p: CanvasData, maleId: string, femaleId: string, base: CanvasConfig): EditResult {
  const cfg = resolveEditLayoutConfig(p, base);
  const male = p.nodes.find(n => n.id === maleId);
  const female = p.nodes.find(n => n.id === femaleId);
  if (!male || !female) return p;
  const hasCoupleEdge = p.edges.some(e =>
    (e.type === "couple" || e.type === "consanguinity") &&
    ((e.sourceId === maleId && e.targetId === femaleId) || (e.sourceId === femaleId && e.targetId === maleId)),
  );
  const now = Date.now();
  const nid = `n${now}-${Math.random().toString(36).slice(2, 6)}`;
  const newChild: PedigreeNode = {
    id: nid, type: "unknown", ...NEW_PERSON_DEFAULTS,
    x: (male.x + female.x) / 2,
    y: Math.max(male.y, female.y) + cfg.genGrid,
  };
  const edgesToAdd: PedigreeEdge[] = [];
  if (!hasCoupleEdge) edgesToAdd.push({ id: `e${now}`, type: "couple", sourceId: maleId, targetId: femaleId });
  edgesToAdd.push({ id: `e${now + 1}`, type: "parent-child", sourceId: maleId, targetId: nid });
  edgesToAdd.push({ id: `e${now + 2}`, type: "parent-child", sourceId: femaleId, targetId: nid });
  const allNodes = [...p.nodes, newChild];
  const allEdges = [...p.edges, ...edgesToAdd];
  const resolved = layoutAfterEdit(allNodes, allEdges, new Set([nid]), cfg, base.crossingMinimizationSweeps);
  if (!resolved.ok) return resolved;
  return { ...p, nodes: resolved.nodes, edges: allEdges };
}

/** Flips the inverted flag on a couple edge and re-lays out the two partners. */
export function toggleCoupleInvertedEdge(p: CanvasData, edgeId: string, base: CanvasConfig): EditResult {
  const nextEdges = p.edges.map(e => e.id === edgeId ? { ...e, inverted: !(e.inverted ?? false) } : e);
  const edge = p.edges.find(e => e.id === edgeId);
  if (!edge || (edge.type !== "couple" && edge.type !== "consanguinity")) return { ...p, edges: nextEdges };

  const cfg = resolveEditLayoutConfig(p, base);
  const resolved = layoutAfterEdit(
    p.nodes, nextEdges, new Set([edge.sourceId, edge.targetId]), cfg, base.crossingMinimizationSweeps,
  );
  if (!resolved.ok) return resolved;
  return { ...p, nodes: resolved.nodes, edges: nextEdges };
}
