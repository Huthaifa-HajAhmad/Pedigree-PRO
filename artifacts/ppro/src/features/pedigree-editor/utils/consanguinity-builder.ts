import {
  analyzeCoupleLineage,
  analyzePartnerSide,
  getParentIds,
  type CoupleLineageAnalysis,
} from "./consanguinity-lineage";
import {
  ensureParents,
  linkSiblingsSharingParents,
  markCoupleConsanguineous,
  parentPriority,
  sharesConfirmedParents,
} from "./consanguinity-linking";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import { computeAutoLayout } from "@/lib/auto-layout";
import { validatePedigree, type ValidationIssue } from "@/lib/validate-pedigree";

export type CoupleRelationshipKind =
  "first_cousins" | "second_cousins" | "double_first_cousins" | "uncle_niece" | "not_sure";

export interface CoupleRelationshipOptions {
  side?: "maternal" | "paternal";
  olderPartnerId?: string;
}

export type CoupleRelationshipResult =
  { ok: true; canvas: CanvasData } | { ok: false; reason: string; canvas: CanvasData };

function candidateScore(canvas: CanvasData, anchorId: string, candidateId: string): number {
  if (sharesConfirmedParents(canvas, anchorId, candidateId)) return 3;
  return parentPriority(canvas, candidateId);
}

function orderCandidatesForAnchor(canvas: CanvasData, anchorId: string, ids: readonly string[]): string[] {
  return [...ids].sort((a, b) => candidateScore(canvas, anchorId, b) - candidateScore(canvas, anchorId, a));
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
  const candidates = orderCandidatesForAnchor(pB.canvas, sharedParentA, [pB.motherId, pB.fatherId]);

  let lastReason = "Cannot link as first cousins with existing confirmed grandparents.";
  for (const candidateB of candidates) {
    const linked = linkSiblingsSharingParents(pB.canvas, sharedParentA, candidateB);
    if (!linked.ok) {
      lastReason = linked.reason;
      continue;
    }
    const err = findNewValidationError(canvas, linked.canvas);
    if (!err) return linked;
    lastReason = err;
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

function secondCousinBranchScore(canvas: CanvasData, gpACandidates: readonly string[], parentBId: string): number {
  const gpIds = getParentIds(canvas.edges, parentBId);
  const bestGp = gpIds.reduce(
    (best, gpId) => Math.max(best, ...gpACandidates.map((gpAId) => candidateScore(canvas, gpAId, gpId))),
    0,
  );
  return bestGp * 10 + parentPriority(canvas, parentBId);
}

function trySecondCousinGp(
  baseline: CanvasData,
  gpBCanvas: CanvasData,
  candGpA: string,
  gpBCandidates: readonly string[],
): CoupleRelationshipResult {
  let lastReason = "Cannot link as second cousins with existing confirmed great-grandparents.";
  for (const candGpB of orderCandidatesForAnchor(gpBCanvas, candGpA, gpBCandidates)) {
    const linked = linkSiblingsSharingParents(gpBCanvas, candGpA, candGpB);
    if (!linked.ok) {
      lastReason = linked.reason;
      continue;
    }
    const err = findNewValidationError(baseline, linked.canvas);
    if (!err) return linked;
    lastReason = err;
  }
  return { ok: false, reason: lastReason, canvas: baseline };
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
  const pBCandidates = [pB.motherId, pB.fatherId].sort(
    (a, b) =>
      secondCousinBranchScore(pB.canvas, gpACandidates, b) - secondCousinBranchScore(pB.canvas, gpACandidates, a),
  );

  let lastReason = "Cannot link as second cousins with existing confirmed great-grandparents.";
  for (const candBParent of pBCandidates) {
    const gpB = ensureParents(pB.canvas, candBParent);
    const gpBIds = [gpB.motherId, gpB.fatherId];
    for (const candGpA of gpACandidates) {
      const attempt = trySecondCousinGp(canvas, gpB.canvas, candGpA, gpBIds);
      if (attempt.ok) return attempt;
      lastReason = attempt.reason;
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

export function findNewValidationError(baseline: CanvasData, candidate: CanvasData): string | null {
  return findNewValidationIssues(baseline, candidate).error;
}

/**
 * Validation issues that `candidate` introduces over `baseline`: the first new error
 * (blocking) and the messages of new warnings (advisory, e.g. an avuncular union's
 * elevated recessive risk). Warning messages are generic and carry no person labels.
 */
export function findNewValidationIssues(
  baseline: CanvasData,
  candidate: CanvasData,
): { error: string | null; warnings: string[] } {
  const prevKeys = new Set(validatePedigree(baseline).issues.map(issueKey));
  let error: string | null = null;
  const warnings: string[] = [];
  for (const issue of validatePedigree(candidate).issues) {
    if (prevKeys.has(issueKey(issue))) continue;
    if (issue.severity === "error") error ??= issue.detail ?? issue.message;
    else if (issue.severity === "warning" && !warnings.includes(issue.message)) warnings.push(issue.message);
  }
  return { error, warnings };
}

function relayoutCanvas(canvas: CanvasData): CanvasData {
  const hasPinned = canvas.nodes.some((n) => n.pinned);
  // Always run auto-layout (respecting pinned positions) so newly created ancestor rows get valid Y levels.
  return syncPlaceholderFlags({ ...canvas, nodes: computeAutoLayout(canvas.nodes, canvas.edges, hasPinned) });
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
