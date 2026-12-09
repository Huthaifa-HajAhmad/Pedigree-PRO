import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { LayoutConflict } from "@/lib/layout-bounds";
import { buildGenerations } from "@/lib/layout-generations";
import { makeSpaceAtX } from "@/lib/layout-insert";
import { resolveAllCollisionsChecked } from "@/lib/layout-engine";
import { resolveEditLayoutConfig, pinnedConflictAtX } from "./layout-edit";
import { NEW_PERSON_DEFAULTS } from "./new-person";
import { oppositeType, partnerInsertion } from "./partner-slot";

// The parent already has a partner, so the child is simply linked to both.
function linkWithExistingCouple(p: CanvasData, parentId: string, childId: string, couple: PedigreeEdge): CanvasData {
  const partnerId = couple.sourceId === parentId ? couple.targetId : couple.sourceId;
  const now = Date.now();
  return {
    ...p,
    edges: [
      ...p.edges,
      { id: `e${now}`, type: "parent-child" as const, sourceId: parentId, targetId: childId },
      { id: `e${now + 1}`, type: "parent-child" as const, sourceId: partnerId, targetId: childId },
    ],
  };
}

// The parent has no partner, so a new partner is placed beside them first, then the child is linked to both.
function linkWithNewPartner(
  p: CanvasData,
  parent: PedigreeNode,
  parentId: string,
  childId: string,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const cfg = resolveEditLayoutConfig(p, base);
  const ts = Date.now();
  const mid = `n${ts}-${Math.random().toString(36).slice(2, 6)}_auto`;
  const { insertX, gap } = partnerInsertion(p, parent, cfg.nodeGap);
  const pinnedConflict = pinnedConflictAtX(p.nodes, insertX);
  if (pinnedConflict) return pinnedConflict;

  const shiftedNodes = makeSpaceAtX(p.nodes, insertX, gap);
  const newPartner = { id: mid, type: oppositeType(parent.type), ...NEW_PERSON_DEFAULTS, x: insertX, y: parent.y };
  const nodesWithPartner = [...shiftedNodes, newPartner];
  const edgesWithPartner: PedigreeEdge[] = [...p.edges, { id: `e${ts}`, type: "couple", sourceId: parentId, targetId: mid }];

  const genIndexOf = buildGenerations(nodesWithPartner, edgesWithPartner);
  const resolved = resolveAllCollisionsChecked(
    nodesWithPartner, edgesWithPartner, undefined, cfg.nodeGap, cfg.genGrid, genIndexOf, undefined,
    cfg.twinGapMono, cfg.twinGapDizygotic, undefined, cfg.coupleSpacing, cfg.documentBounds,
  );
  if (!resolved.ok) return resolved;

  const allEdges: PedigreeEdge[] = [
    ...edgesWithPartner,
    { id: `e${ts + 1}`, type: "parent-child", sourceId: parentId, targetId: childId },
    { id: `e${ts + 2}`, type: "parent-child", sourceId: mid, targetId: childId },
  ];
  return { ...p, nodes: resolved.nodes, edges: allEdges };
}

/**
 * Links `childId` to `parentId` as a parent-child edge. When the parent has no
 * partner, a new partner is created first so the child has two parents.
 */
export function linkParentChild(
  p: CanvasData,
  parentId: string,
  childId: string,
  base: CanvasConfig,
): CanvasData | LayoutConflict {
  const parent = p.nodes.find(n => n.id === parentId);
  if (!parent) return p;

  const couple = p.edges.find(ed =>
    (ed.type === "couple" || ed.type === "consanguinity") && (ed.sourceId === parentId || ed.targetId === parentId),
  );
  if (couple) return linkWithExistingCouple(p, parentId, childId, couple);
  return linkWithNewPartner(p, parent, parentId, childId, base);
}
