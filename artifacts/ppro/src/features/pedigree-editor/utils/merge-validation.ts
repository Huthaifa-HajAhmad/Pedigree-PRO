import { buildMergedCanvas } from "./merge-metadata";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { validatePedigree, type ValidationIssue } from "@/lib/validate-pedigree";

export interface MergeValidationResult {
  valid: boolean;
  reason?: string;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function collectAncestors(edges: readonly PedigreeEdge[], startId: string): Set<string> {
  const ancestors = new Set<string>();
  const queue = [startId];
  for (let i = 0; i < queue.length; i++) {
    const curr = queue[i]!;
    for (const e of edges) {
      if (e.type === "parent-child" && e.targetId === curr && !ancestors.has(e.sourceId)) {
        ancestors.add(e.sourceId);
        queue.push(e.sourceId);
      }
    }
  }
  return ancestors;
}

function hasParentOverflowAfterRewrite(edges: readonly PedigreeEdge[], dupId: string, targetId: string): boolean {
  const parentsByChild = new Map<string, Set<string>>();
  for (const e of edges) {
    if (e.type !== "parent-child") continue;
    const src = e.sourceId === dupId ? targetId : e.sourceId;
    const tgt = e.targetId === dupId ? targetId : e.targetId;
    if (src === tgt) continue;
    const set = parentsByChild.get(tgt) ?? new Set<string>();
    set.add(src);
    if (set.size > 2) return true;
    parentsByChild.set(tgt, set);
  }
  return false;
}

function areCouplePartners(edges: readonly PedigreeEdge[], aId: string, bId: string): boolean {
  return edges.some(
    (e) =>
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId)),
  );
}

function isPregOrSabType(node: PedigreeNode): boolean {
  return node.type === "pregnancy" || node.type === "sab";
}

function isBiologicalParent(edges: readonly PedigreeEdge[], nodeId: string): boolean {
  return edges.some((e) => e.type === "parent-child" && e.sourceId === nodeId);
}

function checkVitalStatusGuards(
  edges: readonly PedigreeEdge[],
  dup: PedigreeNode,
  target: PedigreeNode,
): MergeValidationResult | null {
  const dupPregSab = isPregOrSabType(dup);
  const targetPregSab = isPregOrSabType(target);
  if (dupPregSab && targetPregSab && dup.type !== target.type) {
    return { valid: false, reason: "Cannot merge a pregnancy with a miscarriage (SAB)." };
  }
  if (dupPregSab !== targetPregSab) {
    return { valid: false, reason: "Cannot merge a pregnancy or miscarriage with a born person." };
  }
  const mergesStillbirthWithLiving =
    (Boolean(dup.stillbirth) && !target.deceased && !target.stillbirth) ||
    (Boolean(target.stillbirth) && !dup.deceased && !dup.stillbirth);
  if (mergesStillbirthWithLiving) {
    return { valid: false, reason: "Cannot merge a stillbirth with a living person." };
  }
  const mergesStillbirthWithParent =
    (Boolean(dup.stillbirth) && isBiologicalParent(edges, target.id)) ||
    (Boolean(target.stillbirth) && isBiologicalParent(edges, dup.id));
  if (mergesStillbirthWithParent) {
    return { valid: false, reason: "Cannot merge a stillbirth with a biological parent." };
  }
  return null;
}

function hasConflictingSexes(dup: PedigreeNode, target: PedigreeNode): boolean {
  return (dup.type === "male" && target.type === "female") || (dup.type === "female" && target.type === "male");
}

function normalizeIssueKey(issue: ValidationIssue, dupId?: string, targetId?: string): string {
  const mappedIds = issue.nodeIds.map((id) => (dupId && targetId && id === dupId ? targetId : id));
  return `${issue.type}:${[...new Set(mappedIds)].sort().join(",")}`;
}

function findNewMergeValidationError(baseline: CanvasData, dupId: string, targetId: string): string | null {
  const trial = buildMergedCanvas(baseline, dupId, targetId);
  const prev = validatePedigree(baseline);
  const next = validatePedigree(trial);
  const prevKeys = new Set(
    prev.issues.filter((i) => i.severity === "error").map((i) => normalizeIssueKey(i, dupId, targetId)),
  );
  for (const issue of next.issues) {
    if (issue.severity === "error" && !prevKeys.has(normalizeIssueKey(issue))) {
      return issue.detail ?? issue.message;
    }
  }
  return null;
}

function checkDirectMergeGuards(
  canvas: CanvasData,
  dup: PedigreeNode,
  target: PedigreeNode,
): MergeValidationResult | null {
  if (dup.isPlaceholder || target.isPlaceholder) {
    return { valid: false, reason: "Cannot merge unasked placeholder nodes." };
  }
  if (areCouplePartners(canvas.edges, dup.id, target.id)) {
    return { valid: false, reason: "Cannot merge two partners of the same couple." };
  }
  if (hasConflictingSexes(dup, target)) {
    return { valid: false, reason: "Cannot merge people with conflicting biological sexes (male and female)." };
  }
  return checkVitalStatusGuards(canvas.edges, dup, target);
}

/**
 * Checks whether merging `duplicateId` into `targetId` is clinically and structurally safe.
 */
export function validateNodeMerge(canvas: CanvasData, duplicateId: string, targetId: string): MergeValidationResult {
  if (duplicateId === targetId) {
    return { valid: false, reason: "Cannot merge a person with themselves." };
  }
  const dup = canvas.nodes.find((n) => n.id === duplicateId);
  const target = canvas.nodes.find((n) => n.id === targetId);
  if (!dup || !target) {
    return { valid: false, reason: "Selected person was not found." };
  }
  const guardFailure = checkDirectMergeGuards(canvas, dup, target);
  if (guardFailure) return guardFailure;

  const targetAncestors = collectAncestors(canvas.edges, targetId);
  const dupAncestors = collectAncestors(canvas.edges, duplicateId);
  if (targetAncestors.has(duplicateId) || dupAncestors.has(targetId)) {
    return { valid: false, reason: "Direct ancestor/descendant merge would create a cycle." };
  }
  if (hasParentOverflowAfterRewrite(canvas.edges, duplicateId, targetId)) {
    return { valid: false, reason: "Merge would leave a child with more than 2 biological parents." };
  }
  const validationError = findNewMergeValidationError(canvas, duplicateId, targetId);
  if (validationError) return { valid: false, reason: validationError };
  return { valid: true };
}
