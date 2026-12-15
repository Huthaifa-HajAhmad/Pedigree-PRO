import { buildMergedCanvas } from "./merge-metadata";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { validatePedigree, type ValidationIssue, type ValidationResult } from "@/lib/validate-pedigree";

export interface MergeValidationResult {
  valid: boolean;
  reason?: string;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

interface MergeValidationIndex {
  nodeById: Map<string, PedigreeNode>;
  parentsByChild: Map<string, string[]>;
  biologicalParents: Set<string>;
  couplePairKeys: Set<string>;
}

function buildMergeValidationIndex(canvas: CanvasData): MergeValidationIndex {
  const nodeById = new Map<string, PedigreeNode>();
  for (const n of canvas.nodes) nodeById.set(n.id, n);

  const parentsByChild = new Map<string, string[]>();
  const biologicalParents = new Set<string>();
  const couplePairKeys = new Set<string>();

  for (const e of canvas.edges) {
    if (e.type === "parent-child") {
      let list = parentsByChild.get(e.targetId);
      if (!list) {
        list = [];
        parentsByChild.set(e.targetId, list);
      }
      list.push(e.sourceId);
      biologicalParents.add(e.sourceId);
    } else if (COUPLE_TYPES.has(e.type)) {
      const pairKey = e.sourceId < e.targetId ? `${e.sourceId}:${e.targetId}` : `${e.targetId}:${e.sourceId}`;
      couplePairKeys.add(pairKey);
    }
  }

  return { nodeById, parentsByChild, biologicalParents, couplePairKeys };
}

function collectAncestors(parentsByChild: Map<string, string[]>, startId: string): Set<string> {
  const ancestors = new Set<string>();
  const queue = [startId];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++]!;
    for (const pid of parentsByChild.get(curr) ?? []) {
      if (!ancestors.has(pid)) {
        ancestors.add(pid);
        queue.push(pid);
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
    let set = parentsByChild.get(tgt);
    if (!set) {
      set = new Set<string>();
      parentsByChild.set(tgt, set);
    }
    set.add(src);
    if (set.size > 2) return true;
  }
  return false;
}

function isPregOrSabType(node: PedigreeNode): boolean {
  return node.type === "pregnancy" || node.type === "sab";
}

function checkVitalStatusGuards(
  index: MergeValidationIndex,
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
    (Boolean(dup.stillbirth) && index.biologicalParents.has(target.id)) ||
    (Boolean(target.stillbirth) && index.biologicalParents.has(dup.id));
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

function findNewMergeValidationError(
  baseline: CanvasData,
  baselineValidation: ValidationResult,
  dupId: string,
  targetId: string,
): string | null {
  const trial = buildMergedCanvas(baseline, dupId, targetId);
  const next = validatePedigree(trial);
  const prevKeys = new Set(
    baselineValidation.issues.filter((i) => i.severity === "error").map((i) => normalizeIssueKey(i, dupId, targetId)),
  );
  for (const issue of next.issues) {
    if (issue.severity === "error" && !prevKeys.has(normalizeIssueKey(issue))) {
      return issue.detail ?? issue.message;
    }
  }
  return null;
}

function checkDirectMergeGuards(
  index: MergeValidationIndex,
  dup: PedigreeNode,
  target: PedigreeNode,
): MergeValidationResult | null {
  if (dup.isPlaceholder || target.isPlaceholder) {
    return { valid: false, reason: "Cannot merge unasked placeholder nodes." };
  }
  const pairKey = dup.id < target.id ? `${dup.id}:${target.id}` : `${target.id}:${dup.id}`;
  if (index.couplePairKeys.has(pairKey)) {
    return { valid: false, reason: "Cannot merge two partners of the same couple." };
  }
  if (hasConflictingSexes(dup, target)) {
    return { valid: false, reason: "Cannot merge people with conflicting biological sexes (male and female)." };
  }
  return checkVitalStatusGuards(index, dup, target);
}

/**
 * Builds a batched validator for a fixed `duplicateId` on `canvas`, sharing the
 * pre-indexed graph and baseline validation result across all candidate comparisons.
 */
export function createNodeMergeValidator(
  canvas: CanvasData,
  duplicateId: string,
): (targetId: string) => MergeValidationResult {
  const index = buildMergeValidationIndex(canvas);
  const dup = index.nodeById.get(duplicateId);
  let dupAncestors: Set<string> | null = null;
  let baselineValidation: ValidationResult | null = null;

  return (targetId: string): MergeValidationResult => {
    if (duplicateId === targetId) {
      return { valid: false, reason: "Cannot merge a person with themselves." };
    }
    const target = index.nodeById.get(targetId);
    if (!dup || !target) {
      return { valid: false, reason: "Selected person was not found." };
    }
    const guardFailure = checkDirectMergeGuards(index, dup, target);
    if (guardFailure) return guardFailure;

    if (!dupAncestors) {
      dupAncestors = collectAncestors(index.parentsByChild, duplicateId);
    }
    if (dupAncestors.has(targetId) || collectAncestors(index.parentsByChild, targetId).has(duplicateId)) {
      return { valid: false, reason: "Direct ancestor/descendant merge would create a cycle." };
    }
    if (hasParentOverflowAfterRewrite(canvas.edges, duplicateId, targetId)) {
      return { valid: false, reason: "Merge would leave a child with more than 2 biological parents." };
    }
    if (!baselineValidation) {
      baselineValidation = validatePedigree(canvas);
    }
    const validationError = findNewMergeValidationError(canvas, baselineValidation, duplicateId, targetId);
    if (validationError) return { valid: false, reason: validationError };
    return { valid: true };
  };
}

/**
 * Checks whether merging `duplicateId` into `targetId` is clinically and structurally safe.
 */
export function validateNodeMerge(canvas: CanvasData, duplicateId: string, targetId: string): MergeValidationResult {
  return createNodeMergeValidator(canvas, duplicateId)(targetId);
}
