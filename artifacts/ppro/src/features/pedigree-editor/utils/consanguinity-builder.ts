import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter } from "@/lib/layout-engine";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";
import { validatePedigree, type ValidationIssue } from "@/lib/validate-pedigree";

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

export type CoupleRelationshipResult =
  { ok: true; canvas: CanvasData } | { ok: false; reason: string; canvas: CanvasData };

type ParentStatus = "none" | "placeholder" | "confirmed";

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

/**
 * Computes minimum ancestor distances along non-placeholder parent-child edges so
 * older-generation inference relies only on connected shared ancestors, never placeholders.
 */
function collectConfirmedAncestorDepths(
  edges: readonly PedigreeEdge[],
  startId: string,
  effectivePlaceholders: ReadonlySet<string>,
): Map<string, number> {
  const depths = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [];
  for (const pid of getParentIds(edges, startId)) {
    if (!effectivePlaceholders.has(pid)) {
      depths.set(pid, 1);
      queue.push({ id: pid, depth: 1 });
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const { id, depth } = queue[i]!;
    for (const pid of getParentIds(edges, id)) {
      if (effectivePlaceholders.has(pid) || depths.has(pid)) continue;
      depths.set(pid, depth + 1);
      queue.push({ id: pid, depth: depth + 1 });
    }
  }
  return depths;
}

function inferOlderFromSharedAncestors(canvas: CanvasData, partnerAId: string, partnerBId: string): string | undefined {
  const effectivePh = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  const depthsA = collectConfirmedAncestorDepths(canvas.edges, partnerAId, effectivePh);
  const depthsB = collectConfirmedAncestorDepths(canvas.edges, partnerBId, effectivePh);

  let bestScore = Infinity;
  let bestOlder: string | undefined;
  for (const [ancId, dA] of depthsA) {
    const dB = depthsB.get(ancId);
    if (dB === undefined || dA === dB) continue;
    if (dA + dB < bestScore) {
      bestScore = dA + dB;
      bestOlder = dA < dB ? partnerAId : partnerBId;
    }
  }
  return bestOlder;
}

/**
 * Evaluates whether a single partner has an unambiguous maternal or paternal branch
 * based on existing parents and grandparents.
 */
export function analyzePartnerSide(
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

  const sideInfo = analyzePartnerSide(canvas, anchoredPartnerId);
  const inferredOlderPartnerId = inferOlderFromSharedAncestors(canvas, partnerAId, partnerBId);

  return {
    partnerAId,
    partnerBId,
    needsSideFollowUp: !sideInfo.unambiguous,
    ...(sideInfo.side ? { inferredSide: sideInfo.side } : {}),
    anchoredPartnerId,
    needsOlderGenFollowUp: !inferredOlderPartnerId,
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
  const working = promoteNodeAndPathToProband(canvas, childId);
  const byId = new Map(working.nodes.map((n) => [n.id, n]));
  const existing = getParentIds(working.edges, childId);

  if (existing.length >= 2) {
    const pNodes = existing.map((id) => byId.get(id)!).filter(Boolean);
    const mother = pNodes.find((n) => n.type === "female") ?? pNodes[1]!;
    const father = pNodes.find((n) => n.id !== mother.id) ?? pNodes[0]!;
    const edges = addCoupleIfMissing(working.edges, father.id, mother.id);
    return { canvas: { ...working, edges }, motherId: mother.id, fatherId: father.id };
  }

  if (existing.length === 1) {
    const existingId = existing[0]!;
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

function classifyParents(canvas: CanvasData, nodeId: string): { ids: string[]; status: ParentStatus } {
  const ids = getParentIds(canvas.edges, nodeId);
  if (ids.length === 0) return { ids, status: "none" };
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const allPlaceholder = ids.every((pid) => byId.get(pid)?.isPlaceholder === true);
  return { ids, status: allPlaceholder ? "placeholder" : "confirmed" };
}

function removeOrphanedPlaceholders(canvas: CanvasData, childId: string, oldParentIds: readonly string[]): CanvasData {
  // Disconnect old placeholder parents from childId, then prune orphaned placeholder ancestors.
  const oldSet = new Set(oldParentIds);
  const candidatePool = new Set<string>(oldParentIds);
  const queue = [...oldParentIds];
  for (let i = 0; i < queue.length; i++) {
    for (const pid of getParentIds(canvas.edges, queue[i]!)) {
      if (!candidatePool.has(pid)) {
        candidatePool.add(pid);
        queue.push(pid);
      }
    }
  }

  let edges = canvas.edges.filter(
    (e) => !(e.type === "parent-child" && e.targetId === childId && oldSet.has(e.sourceId)),
  );
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const removed = new Set<string>();
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of candidatePool) {
      const node = byId.get(id);
      if (removed.has(id) || !node?.isPlaceholder || node.proband) continue;
      const hasChild = edges.some((e) => e.type === "parent-child" && e.sourceId === id);
      const hasExternalPartner = edges.some(
        (e) =>
          COUPLE_TYPES.has(e.type) &&
          ((e.sourceId === id && !candidatePool.has(e.targetId)) ||
            (e.targetId === id && !candidatePool.has(e.sourceId))),
      );
      if (!hasChild && !hasExternalPartner) {
        removed.add(id);
        edges = edges.filter((e) => e.sourceId !== id && e.targetId !== id);
        progress = true;
      }
    }
  }
  return removed.size === 0
    ? { ...canvas, edges }
    : { ...canvas, nodes: canvas.nodes.filter((n) => !removed.has(n.id)), edges };
}

function attachChildToCouple(canvas: CanvasData, fatherId: string, motherId: string, childId: string): CanvasData {
  let edges = addParentChildIfMissing(canvas.edges, fatherId, childId);
  edges = addParentChildIfMissing(edges, motherId, childId);
  return { ...canvas, edges };
}

function linkNodeToExistingParentPair(
  canvas: CanvasData,
  anchorNodeId: string,
  otherNodeId: string,
  otherStatus: ParentStatus,
  otherParentIds: readonly string[],
): CanvasData {
  const couple = ensureParents(canvas, anchorNodeId);
  const cleaned =
    otherStatus === "placeholder"
      ? removeOrphanedPlaceholders(couple.canvas, otherNodeId, otherParentIds)
      : couple.canvas;
  return attachChildToCouple(cleaned, couple.fatherId, couple.motherId, otherNodeId);
}

/**
 * Connects `aId` and `bId` under one shared biological parent couple, reusing
 * confirmed parents when compatible, replacing unasked placeholders, or blocking on conflict.
 */
function linkSiblingsSharingParents(canvas: CanvasData, aId: string, bId: string): CoupleRelationshipResult {
  if (aId === bId) {
    return { ok: false, reason: "Cannot link a person as their own sibling.", canvas };
  }
  const pA = classifyParents(canvas, aId);
  const pB = classifyParents(canvas, bId);

  if (pA.status === "confirmed" && pB.status === "confirmed") {
    const setA = new Set(pA.ids);
    const setB = new Set(pB.ids);
    if (pA.ids.every((id) => setB.has(id))) {
      const couple = ensureParents(canvas, bId);
      return { ok: true, canvas: attachChildToCouple(couple.canvas, couple.fatherId, couple.motherId, aId) };
    }
    if (pB.ids.every((id) => setA.has(id))) {
      const couple = ensureParents(canvas, aId);
      return { ok: true, canvas: attachChildToCouple(couple.canvas, couple.fatherId, couple.motherId, bId) };
    }
    return { ok: false, reason: "Cannot link branches: both sides already have different confirmed parents.", canvas };
  }

  if (pA.status === "confirmed") {
    return { ok: true, canvas: linkNodeToExistingParentPair(canvas, aId, bId, pB.status, pB.ids) };
  }
  if (pB.status === "confirmed") {
    return { ok: true, canvas: linkNodeToExistingParentPair(canvas, bId, aId, pA.status, pA.ids) };
  }
  if (pB.ids.length >= 2 && pA.ids.length < 2) {
    return { ok: true, canvas: linkNodeToExistingParentPair(canvas, bId, aId, pA.status, pA.ids) };
  }
  return { ok: true, canvas: linkNodeToExistingParentPair(canvas, aId, bId, pB.status, pB.ids) };
}

function parentPriority(canvas: CanvasData, nodeId: string): number {
  const { status } = classifyParents(canvas, nodeId);
  if (status === "none") return 0;
  if (status === "placeholder") return 1;
  return 2;
}

function applyFirstCousins(
  canvas: CanvasData,
  anchoredId: string,
  otherId: string,
  side: "maternal" | "paternal",
): CoupleRelationshipResult {
  const pA = ensureParents(canvas, anchoredId);
  const sharedParentA = side === "maternal" ? pA.motherId : pA.fatherId;
  const pB = ensureParents(pA.canvas, otherId);
  const candidates = [pB.motherId, pB.fatherId].sort(
    (a, b) => parentPriority(pB.canvas, a) - parentPriority(pB.canvas, b),
  );

  let lastReason = "Cannot link as first cousins with existing confirmed grandparents.";
  for (const candidateB of candidates) {
    const linked = linkSiblingsSharingParents(pB.canvas, sharedParentA, candidateB);
    if (linked.ok) return linked;
    lastReason = linked.reason;
  }
  return { ok: false, reason: lastReason, canvas };
}

function applyDoubleFirstCousins(canvas: CanvasData, anchoredId: string, otherId: string): CoupleRelationshipResult {
  const pA = ensureParents(canvas, anchoredId);
  const pB = ensureParents(pA.canvas, otherId);
  const pairings: Array<[string, string]> = [
    [pB.motherId, pB.fatherId],
    [pB.fatherId, pB.motherId],
  ];

  let lastReason = "Cannot link as double first cousins with existing confirmed grandparents.";
  for (const [matchMat, matchPat] of pairings) {
    const first = linkSiblingsSharingParents(pB.canvas, pA.motherId, matchMat);
    if (!first.ok) {
      lastReason = first.reason;
      continue;
    }
    const second = linkSiblingsSharingParents(first.canvas, pA.fatherId, matchPat);
    if (!second.ok) {
      lastReason = second.reason;
      continue;
    }
    const err = findNewValidationError(canvas, second.canvas);
    if (!err) return second;
    lastReason = err;
  }
  return { ok: false, reason: lastReason, canvas };
}

function orderByExistingParents(canvas: CanvasData, ids: readonly string[]): string[] {
  return [...ids].sort((a, b) => parentPriority(canvas, b) - parentPriority(canvas, a));
}

function applySecondCousins(
  canvas: CanvasData,
  anchoredId: string,
  otherId: string,
  side: "maternal" | "paternal",
): CoupleRelationshipResult {
  const pA = ensureParents(canvas, anchoredId);
  const sharedParentA = side === "maternal" ? pA.motherId : pA.fatherId;
  const gpA = ensureParents(pA.canvas, sharedParentA);
  const pB = ensureParents(gpA.canvas, otherId);
  const gpACandidates = orderByExistingParents(pB.canvas, [gpA.motherId, gpA.fatherId]);
  const pBCandidates = orderByExistingParents(pB.canvas, [pB.motherId, pB.fatherId]);

  let lastReason = "Cannot link as second cousins with existing confirmed great-grandparents.";
  for (const candBParent of pBCandidates) {
    const gpB = ensureParents(pB.canvas, candBParent);
    const gpBCandidates = orderByExistingParents(gpB.canvas, [gpB.motherId, gpB.fatherId]);
    for (const candGpA of gpACandidates) {
      for (const candGpB of gpBCandidates) {
        const linked = linkSiblingsSharingParents(gpB.canvas, candGpA, candGpB);
        if (linked.ok) return linked;
        lastReason = linked.reason;
      }
    }
  }
  return { ok: false, reason: lastReason, canvas };
}

function applyUncleNiece(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
  olderId: string,
  side: "maternal" | "paternal",
): CoupleRelationshipResult {
  const youngerId = olderId === partnerAId ? partnerBId : partnerAId;
  const pY = ensureParents(canvas, youngerId);
  const targetParent = side === "maternal" ? pY.motherId : pY.fatherId;
  return linkSiblingsSharingParents(pY.canvas, targetParent, olderId);
}

function issueKey(issue: ValidationIssue): string {
  return `${issue.type}:${[...issue.nodeIds].sort().join(",")}`;
}

function findNewValidationError(baseline: CanvasData, candidate: CanvasData): string | null {
  const prev = validatePedigree(baseline);
  const next = validatePedigree(candidate);
  const prevKeys = new Set(prev.issues.filter((i) => i.severity === "error").map(issueKey));
  for (const issue of next.issues) {
    if (issue.severity === "error" && !prevKeys.has(issueKey(issue))) {
      return issue.detail ?? issue.message;
    }
  }
  return null;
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
    return syncPlaceholderFlags({ ...canvas, nodes: computeAutoLayout(canvas.nodes, canvas.edges, false) });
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
  return syncPlaceholderFlags({ ...canvas, nodes: resolved });
}

/**
 * Attempts to apply a biological consanguinity relationship, returning `{ ok: false, reason }`
 * rather than silently failing or introducing pedigree validation errors.
 */
export function tryApplyCoupleRelationship(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
  kind: CoupleRelationshipKind,
  options: CoupleRelationshipOptions = {},
): CoupleRelationshipResult {
  const analysis = analyzeCoupleLineage(canvas, partnerAId, partnerBId);
  let working = promoteNodeAndPathToProband(canvas, partnerAId);
  working = promoteNodeAndPathToProband(working, partnerBId);
  working = markCoupleConsanguineous(working, partnerAId, partnerBId);

  if (kind === "not_sure") return { ok: true, canvas: syncPlaceholderFlags(working) };

  const anchoredId = analysis.anchoredPartnerId ?? partnerAId;
  const otherId = anchoredId === partnerAId ? partnerBId : partnerAId;
  const side = options.side ?? analysis.inferredSide ?? "maternal";

  let res: CoupleRelationshipResult;
  if (kind === "first_cousins") {
    res = applyFirstCousins(working, anchoredId, otherId, side);
  } else if (kind === "double_first_cousins") {
    res = applyDoubleFirstCousins(working, anchoredId, otherId);
  } else if (kind === "second_cousins") {
    res = applySecondCousins(working, anchoredId, otherId, side);
  } else {
    const olderId = options.olderPartnerId ?? analysis.inferredOlderPartnerId ?? otherId;
    const youngerId = olderId === partnerAId ? partnerBId : partnerAId;
    const uSide = options.side ?? analyzePartnerSide(canvas, youngerId).side ?? "maternal";
    res = applyUncleNiece(working, partnerAId, partnerBId, olderId, uSide);
  }

  if (!res.ok) return { ok: false, reason: res.reason, canvas };
  const laidOut = relayoutCanvas(res.canvas);
  const validationError = findNewValidationError(canvas, laidOut);
  if (validationError) return { ok: false, reason: validationError, canvas };
  return { ok: true, canvas: laidOut };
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
  return tryApplyCoupleRelationship(canvas, partnerAId, partnerBId, kind, options).canvas;
}
