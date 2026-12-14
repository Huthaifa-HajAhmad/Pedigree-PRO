import { analyzeCoupleLineage, analyzePartnerSide, type CoupleLineageAnalysis } from "./consanguinity-lineage";
import {
  ensureParents,
  linkSiblingsSharingParents,
  markCoupleConsanguineous,
  parentPriority,
} from "./consanguinity-linking";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter } from "@/lib/layout-engine";
import { validatePedigree, type ValidationIssue } from "@/lib/validate-pedigree";

export type CoupleRelationshipKind =
  "first_cousins" | "second_cousins" | "double_first_cousins" | "uncle_niece" | "not_sure";

export interface CoupleRelationshipOptions {
  side?: "maternal" | "paternal";
  olderPartnerId?: string;
}

export type CoupleRelationshipResult =
  { ok: true; canvas: CanvasData } | { ok: false; reason: string; canvas: CanvasData };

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

function applyUncleNieceWithAnalysis(
  baseline: CanvasData,
  working: CanvasData,
  analysis: CoupleLineageAnalysis,
  partnerAId: string,
  partnerBId: string,
  otherId: string,
  options: CoupleRelationshipOptions,
): CoupleRelationshipResult {
  const olderId = options.olderPartnerId ?? analysis.inferredOlderPartnerId ?? otherId;
  const youngerId = olderId === partnerAId ? partnerBId : partnerAId;
  const side = options.side ?? analyzePartnerSide(baseline, youngerId).side ?? "maternal";
  return applyUncleNiece(working, partnerAId, partnerBId, olderId, side);
}

function buildRelationshipByKind(
  baseline: CanvasData,
  working: CanvasData,
  analysis: CoupleLineageAnalysis,
  partnerAId: string,
  partnerBId: string,
  kind: Exclude<CoupleRelationshipKind, "not_sure">,
  options: CoupleRelationshipOptions,
): CoupleRelationshipResult {
  const anchoredId = analysis.anchoredPartnerId ?? partnerAId;
  const otherId = anchoredId === partnerAId ? partnerBId : partnerAId;
  const side = options.side ?? analysis.inferredSide ?? "maternal";

  if (kind === "uncle_niece") {
    return applyUncleNieceWithAnalysis(baseline, working, analysis, partnerAId, partnerBId, otherId, options);
  }
  const builders: Record<
    Exclude<CoupleRelationshipKind, "not_sure" | "uncle_niece">,
    () => CoupleRelationshipResult
  > = {
    first_cousins: () => applyFirstCousins(working, anchoredId, otherId, side),
    double_first_cousins: () => applyDoubleFirstCousins(working, anchoredId, otherId),
    second_cousins: () => applySecondCousins(working, anchoredId, otherId, side),
  };
  return builders[kind]();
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

  const res = buildRelationshipByKind(canvas, working, analysis, partnerAId, partnerBId, kind, options);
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
