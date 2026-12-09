import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { buildGenerations } from "@/lib/layout-generations";
import { makeSpaceAtX } from "@/lib/layout-insert";
import { resolveAllCollisionsChecked, recenterAllFamiliesChecked } from "@/lib/layout-engine";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { resolveEditLayoutConfig, pinnedConflictAtX, type EditLayoutConfig } from "./layout-edit";
import { NEW_PERSON_DEFAULTS } from "./new-person";
import { oppositeType, partnerInsertion } from "./partner-slot";

/** Lays out the canvas after a new child is placed, then re-centres its family. */
function settleNewChild(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  cfg: EditLayoutConfig,
): { ok: true; nodes: PedigreeNode[] } | LayoutConflict {
  const genIndexOf = buildGenerations(nodes, edges);
  const collisionLayout = resolveAllCollisionsChecked(nodes, edges, undefined, cfg.nodeGap, cfg.genGrid, genIndexOf, undefined, cfg.twinGapMono, cfg.twinGapDizygotic, undefined, cfg.coupleSpacing);
  if (!collisionLayout.ok) return collisionLayout;
  const centered = recenterAllFamiliesChecked(collisionLayout.nodes, edges, undefined, cfg.nodeGap, cfg.genGrid, genIndexOf, undefined, cfg.twinGapMono, cfg.twinGapDizygotic, cfg.coupleSpacing, cfg.documentBounds);
  if (!centered.ok) return centered;
  return { ok: true, nodes: centered.nodes };
}

/** Adds a child to a couple who already has a link. The child goes halfway between the two parents. */
function addChildOfCouple(
  p: CanvasData,
  source: PedigreeNode,
  partnerId: string,
  nid: string,
  now: number,
  cfg: EditLayoutConfig,
): CanvasData | LayoutConflict {
  const newEdges: PedigreeEdge[] = [
    { id: `e${now}`, type: "parent-child", sourceId: source.id, targetId: nid },
    { id: `e${now + 1}`, type: "parent-child" as const, sourceId: partnerId, targetId: nid },
  ];
  const initialLayout = resolveAllCollisionsChecked(p.nodes, p.edges, undefined, cfg.nodeGap, cfg.genGrid, buildGenerations(p.nodes, p.edges), undefined, cfg.twinGapMono, cfg.twinGapDizygotic, undefined, cfg.coupleSpacing);
  if (!initialLayout.ok) return initialLayout;
  const resolved = initialLayout.nodes;
  const rS = resolved.find(n => n.id === source.id)!;
  const rP = resolved.find(n => n.id === partnerId)!;
  const trueChildX = (rS.x + rP.x) / 2;
  const allEdges = [...p.edges, ...newEdges];
  const child = { id: nid, type: "unknown" as const, ...NEW_PERSON_DEFAULTS, x: trueChildX, y: source.y + cfg.genGrid };
  const settled = settleNewChild([...resolved, child], allEdges, cfg);
  if (!settled.ok) return settled;
  return { ...p, nodes: settled.nodes, edges: allEdges };
}

/** Adds a child to a person who has no partner yet. A new partner is created beside them first. */
function addChildWithNewPartner(
  p: CanvasData,
  source: PedigreeNode,
  nid: string,
  now: number,
  cfg: EditLayoutConfig,
): CanvasData | LayoutConflict {
  const mid = `n${now + 100}`;
  const { insertX, gap } = partnerInsertion(p, source, cfg.nodeGap);
  const pinnedConflict = pinnedConflictAtX(p.nodes, insertX);
  if (pinnedConflict) return pinnedConflict;
  const shiftedNodes = makeSpaceAtX(p.nodes, insertX, gap);
  const newPartner = { id: mid, type: oppositeType(source.type), ...NEW_PERSON_DEFAULTS, x: insertX, y: source.y };
  const nodesWithPartner = [...shiftedNodes, newPartner];
  const edgesWithPartner: PedigreeEdge[] = [...p.edges, { id: `e${now}`, type: "couple", sourceId: source.id, targetId: mid }];

  const initialLayout = resolveAllCollisionsChecked(nodesWithPartner, edgesWithPartner, undefined, cfg.nodeGap, cfg.genGrid, buildGenerations(nodesWithPartner, edgesWithPartner), undefined, cfg.twinGapMono, cfg.twinGapDizygotic, undefined, cfg.coupleSpacing);
  if (!initialLayout.ok) return initialLayout;
  const resolved = initialLayout.nodes;
  const rS = resolved.find(n => n.id === source.id)!;
  const rM = resolved.find(n => n.id === mid)!;
  const trueChildX = (rS.x + rM.x) / 2;
  const child = { id: nid, type: "unknown" as const, ...NEW_PERSON_DEFAULTS, x: trueChildX, y: source.y + cfg.genGrid };
  const allEdges: PedigreeEdge[] = [
    ...edgesWithPartner,
    { id: `e${now + 1}`, type: "parent-child", sourceId: source.id, targetId: nid },
    { id: `e${now + 2}`, type: "parent-child", sourceId: mid, targetId: nid },
  ];
  const settled = settleNewChild([...resolved, child], allEdges, cfg);
  if (!settled.ok) return settled;
  return { ...p, nodes: settled.nodes, edges: allEdges };
}

/** Adds a child under a person, placing the child halfway between the two parents. */
export function addChildNode(
  p: CanvasData,
  source: PedigreeNode,
  nid: string,
  now: number,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const cfg = resolveEditLayoutConfig(p, base);
  const couple = p.edges.find(e => (e.type === "couple" || e.type === "consanguinity") && (e.sourceId === source.id || e.targetId === source.id));
  if (couple) {
    const partnerId = couple.sourceId === source.id ? couple.targetId : couple.sourceId;
    return addChildOfCouple(p, source, partnerId, nid, now, cfg);
  }
  return addChildWithNewPartner(p, source, nid, now, cfg);
}
