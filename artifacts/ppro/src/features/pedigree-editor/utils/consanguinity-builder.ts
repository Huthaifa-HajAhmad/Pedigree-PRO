import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter } from "@/lib/layout-engine";

export type CoupleRelationshipKind =
  "first_cousins" | "second_cousins" | "double_first_cousins" | "uncle_niece" | "not_sure";

export interface CoupleLineageAnalysis {
  partnerAId: string;
  partnerBId: string;
  needsSideFollowUp: boolean;
  inferredSide?: "maternal" | "paternal";
  anchoredPartnerId?: string;
  needsOlderGenFollowUp: boolean;
  inferredOlderPartnerId?: string;
}

export interface CoupleRelationshipOptions {
  side?: "maternal" | "paternal";
  olderPartnerId?: string;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

let consSeq = 0;
function nextId(prefix: string): string {
  consSeq += 1;
  return `${prefix}_${Date.now()}_${consSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

function makeAncestor(id: string, type: PedigreeNode["type"]): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 0,
    y: 0,
    isPlaceholder: false,
    interview: { statusUnknown: true },
  };
}

function getParentIds(edges: readonly PedigreeEdge[], nodeId: string): string[] {
  return edges.filter((e) => e.type === "parent-child" && e.targetId === nodeId).map((e) => e.sourceId);
}

function maxAncestorDepth(edges: readonly PedigreeEdge[], nodeId: string, seen = new Set<string>()): number {
  if (seen.has(nodeId)) return 0;
  seen.add(nodeId);
  const pids = getParentIds(edges, nodeId);
  if (pids.length === 0) return 0;
  return 1 + Math.max(...pids.map((pid) => maxAncestorDepth(edges, pid, new Set(seen))));
}

function analyzeSinglePartnerSide(
  canvas: CanvasData,
  partnerId: string,
): { side?: "maternal" | "paternal"; unambiguous: boolean } {
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const pids = getParentIds(canvas.edges, partnerId);
  if (pids.length === 0) return { unambiguous: false };

  const mother = pids.map((id) => byId.get(id)).find((n) => n?.type === "female");
  const father = pids.map((id) => byId.get(id)).find((n) => n?.type === "male");
  if (pids.length === 1) {
    if (mother) return { side: "maternal", unambiguous: true };
    if (father) return { side: "paternal", unambiguous: true };
    return { unambiguous: false };
  }

  const matGp = mother ? getParentIds(canvas.edges, mother.id).length > 0 : false;
  const patGp = father ? getParentIds(canvas.edges, father.id).length > 0 : false;
  if (matGp && !patGp) return { side: "maternal", unambiguous: true };
  if (patGp && !matGp) return { side: "paternal", unambiguous: true };
  return { unambiguous: false };
}

/**
 * Inspects existing `parent-child` lineage of a couple to decide whether a follow-up
 * tap (maternal vs. paternal side, or which partner is the older generation) is needed.
 */
export function analyzeCoupleLineage(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
): CoupleLineageAnalysis {
  const depthA = maxAncestorDepth(canvas.edges, partnerAId);
  const depthB = maxAncestorDepth(canvas.edges, partnerBId);
  const anchoredPartnerId = depthA >= depthB ? partnerAId : partnerBId;

  const sideInfo = analyzeSinglePartnerSide(canvas, anchoredPartnerId);
  const needsSideFollowUp = !sideInfo.unambiguous;

  let needsOlderGenFollowUp = true;
  let inferredOlderPartnerId: string | undefined;
  if (depthA !== depthB) {
    needsOlderGenFollowUp = false;
    inferredOlderPartnerId = depthA > depthB ? partnerBId : partnerAId;
  }

  return {
    partnerAId,
    partnerBId,
    needsSideFollowUp,
    ...(sideInfo.side ? { inferredSide: sideInfo.side } : {}),
    anchoredPartnerId,
    needsOlderGenFollowUp,
    ...(inferredOlderPartnerId ? { inferredOlderPartnerId } : {}),
  };
}

function addParentChildIfMissing(edges: PedigreeEdge[], parentId: string, childId: string): PedigreeEdge[] {
  if (edges.some((e) => e.type === "parent-child" && e.sourceId === parentId && e.targetId === childId)) {
    return edges;
  }
  return [...edges, { id: nextId("e_pc"), type: "parent-child", sourceId: parentId, targetId: childId }];
}

function addCoupleIfMissing(edges: PedigreeEdge[], aId: string, bId: string): PedigreeEdge[] {
  const exists = edges.some(
    (e) =>
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId)),
  );
  if (exists) return edges;
  return [...edges, { id: nextId("e_c"), type: "couple", sourceId: aId, targetId: bId }];
}

function ensureParents(
  canvas: CanvasData,
  childId: string,
): { canvas: CanvasData; motherId: string; fatherId: string } {
  let working = promoteNodeAndPathToProband(canvas, childId);
  const byId = new Map(working.nodes.map((n) => [n.id, n]));
  const existing = getParentIds(working.edges, childId);

  if (existing.length >= 2) {
    for (const pid of existing) working = promoteNodeAndPathToProband(working, pid);
    const pNodes = existing.map((id) => byId.get(id)!).filter(Boolean);
    const mother = pNodes.find((n) => n.type === "female") ?? pNodes[1]!;
    const father = pNodes.find((n) => n.id !== mother.id) ?? pNodes[0]!;
    const edges = addCoupleIfMissing(working.edges, father.id, mother.id);
    return { canvas: { ...working, edges }, motherId: mother.id, fatherId: father.id };
  }

  if (existing.length === 1) {
    const existingId = existing[0]!;
    working = promoteNodeAndPathToProband(working, existingId);
    const exNode = working.nodes.find((n) => n.id === existingId)!;
    const newSex: PedigreeNode["type"] = exNode.type === "female" ? "male" : "female";
    const newId = nextId("cons_p");
    const newNode = makeAncestor(newId, newSex);
    let edges = addParentChildIfMissing(working.edges, newId, childId);
    edges = addCoupleIfMissing(edges, existingId, newId);
    return {
      canvas: { ...working, nodes: [...working.nodes, newNode], edges },
      motherId: exNode.type === "female" ? existingId : newId,
      fatherId: exNode.type === "female" ? newId : existingId,
    };
  }

  const fatherId = nextId("cons_f");
  const motherId = nextId("cons_m");
  const nodes = [...working.nodes, makeAncestor(fatherId, "male"), makeAncestor(motherId, "female")];
  let edges = addCoupleIfMissing(working.edges, fatherId, motherId);
  edges = addParentChildIfMissing(edges, fatherId, childId);
  edges = addParentChildIfMissing(edges, motherId, childId);
  return { canvas: { ...working, nodes, edges }, motherId, fatherId };
}

function linkGrandparentCouple(canvas: CanvasData, gpMaleId: string, gpFemaleId: string, parentId: string): CanvasData {
  if (getParentIds(canvas.edges, parentId).length > 0) return canvas;
  let edges = addParentChildIfMissing(canvas.edges, gpMaleId, parentId);
  edges = addParentChildIfMissing(edges, gpFemaleId, parentId);
  return { ...canvas, edges };
}

function markCoupleConsanguineous(canvas: CanvasData, aId: string, bId: string): CanvasData {
  let found = false;
  const edges: PedigreeEdge[] = canvas.edges.map((e) => {
    if (
      e.type !== "parent-child" &&
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId))
    ) {
      found = true;
      return { ...e, type: "consanguinity" };
    }
    return e;
  });
  if (!found) {
    edges.push({ id: nextId("e_cons"), type: "consanguinity", sourceId: aId, targetId: bId });
  }
  return { ...canvas, edges };
}

function relayoutCanvas(canvas: CanvasData): CanvasData {
  const hasPinned = canvas.nodes.some((n) => n.pinned);
  if (!hasPinned) {
    return { ...canvas, nodes: computeAutoLayout(canvas.nodes, canvas.edges, false) };
  }
  const genOf = buildGenerations(canvas.nodes, canvas.edges);
  const pinnedIds = new Set(canvas.nodes.filter((n) => n.pinned).map((n) => n.id));
  const resolved = resolveAndRecenter(
    canvas.nodes,
    canvas.edges,
    pinnedIds,
    genOf,
    undefined,
    undefined,
    NODE_GAP,
    GEN_GRID,
  );
  return { ...canvas, nodes: resolved };
}

/**
 * Applies a biological consanguinity relationship to a couple in one pure transition,
 * reusing existing ancestors whenever present.
 */
export function applyCoupleRelationship(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
  kind: CoupleRelationshipKind,
  options: CoupleRelationshipOptions = {},
): CanvasData {
  const analysis = analyzeCoupleLineage(canvas, partnerAId, partnerBId);
  let working = promoteNodeAndPathToProband(canvas, partnerAId);
  working = promoteNodeAndPathToProband(working, partnerBId);
  working = markCoupleConsanguineous(working, partnerAId, partnerBId);

  if (kind === "not_sure") return working;

  const anchoredId = analysis.anchoredPartnerId ?? partnerAId;
  const otherId = anchoredId === partnerAId ? partnerBId : partnerAId;
  const side = options.side ?? analysis.inferredSide ?? "maternal";

  if (kind === "first_cousins") {
    const pA = ensureParents(working, anchoredId);
    const sharedParentA = side === "maternal" ? pA.motherId : pA.fatherId;
    const gp = ensureParents(pA.canvas, sharedParentA);
    const pB = ensureParents(gp.canvas, otherId);
    const sharedParentB = getParentIds(pB.canvas.edges, pB.motherId).length === 0 ? pB.motherId : pB.fatherId;
    return relayoutCanvas(linkGrandparentCouple(pB.canvas, gp.fatherId, gp.motherId, sharedParentB));
  }

  if (kind === "double_first_cousins") {
    const pA = ensureParents(working, anchoredId);
    const matGp = ensureParents(pA.canvas, pA.motherId);
    const patGp = ensureParents(matGp.canvas, pA.fatherId);
    const pB = ensureParents(patGp.canvas, otherId);
    let next = linkGrandparentCouple(pB.canvas, matGp.fatherId, matGp.motherId, pB.motherId);
    next = linkGrandparentCouple(next, patGp.fatherId, patGp.motherId, pB.fatherId);
    return relayoutCanvas(next);
  }

  if (kind === "second_cousins") {
    const pA = ensureParents(working, anchoredId);
    const sharedParentA = side === "maternal" ? pA.motherId : pA.fatherId;
    const gpA = ensureParents(pA.canvas, sharedParentA);
    const ggp = ensureParents(gpA.canvas, gpA.motherId);
    const pB = ensureParents(ggp.canvas, otherId);
    const gpB = ensureParents(pB.canvas, pB.motherId);
    return relayoutCanvas(linkGrandparentCouple(gpB.canvas, ggp.fatherId, ggp.motherId, gpB.motherId));
  }

  // uncle_niece
  const olderId = options.olderPartnerId ?? analysis.inferredOlderPartnerId ?? otherId;
  const youngerId = olderId === partnerAId ? partnerBId : partnerAId;
  const pY = ensureParents(working, youngerId);
  const targetParent = side === "maternal" ? pY.motherId : pY.fatherId;
  const gp = ensureParents(pY.canvas, targetParent);
  return relayoutCanvas(linkGrandparentCouple(gp.canvas, gp.fatherId, gp.motherId, olderId));
}
