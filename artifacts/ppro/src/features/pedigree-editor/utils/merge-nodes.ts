import type {
  CanvasData,
  NodeInterviewMeta,
  PedigreeEdge,
  PedigreeFeature,
  PedigreeNode,
} from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";
import { computeAutoLayout } from "@/lib/auto-layout";
import { buildGenerations, resolveAndRecenter, ROW_TOLERANCE } from "@/lib/layout-engine";
import { validatePedigree, type ValidationIssue } from "@/lib/validate-pedigree";

export interface MergeValidationResult {
  valid: boolean;
  reason?: string;
}

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

function pickString(primary?: string, fallback?: string): string | undefined {
  if (primary?.trim()) return primary;
  if (fallback?.trim()) return fallback;
  return undefined;
}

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

function isPregnancyOrSab(node: PedigreeNode): boolean {
  return node.type === "pregnancy" || node.type === "sab" || Boolean(node.stillbirth);
}

function isBiologicalParent(edges: readonly PedigreeEdge[], nodeId: string): boolean {
  return edges.some((e) => e.type === "parent-child" && e.sourceId === nodeId);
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
  if ((dup.type === "male" && target.type === "female") || (dup.type === "female" && target.type === "male")) {
    return { valid: false, reason: "Cannot merge people with conflicting biological sexes (male and female)." };
  }
  if (
    (isPregnancyOrSab(dup) && isBiologicalParent(canvas.edges, target.id)) ||
    (isPregnancyOrSab(target) && isBiologicalParent(canvas.edges, dup.id))
  ) {
    return { valid: false, reason: "Cannot merge a pregnancy or SAB node with a biological parent." };
  }
  return null;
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

function unionFeatures(target: PedigreeNode, dup: PedigreeNode): PedigreeFeature[] {
  const combined = [...getNodeFeatures(target), ...getNodeFeatures(dup)];
  const seen = new Set<string>();
  const out: PedigreeFeature[] = [];
  for (const f of combined) {
    const key = f.hpoId ? `hpo:${f.hpoId}` : `txt:${f.text.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
  }
  return out;
}

function resolveUnknownFlag(
  hasKnownValue: boolean,
  targetVal: boolean | undefined,
  dupVal: boolean | undefined,
  targetPlaceholder?: boolean,
  dupPlaceholder?: boolean,
): boolean {
  if (hasKnownValue) return false;
  if ((!targetPlaceholder && targetVal === false) || (!dupPlaceholder && dupVal === false)) {
    return false;
  }
  return Boolean(targetVal || dupVal);
}

function mergeInterviewMeta(
  target: PedigreeNode,
  dup: PedigreeNode,
  hasKnownFeatures: boolean,
  hasKnownAge: boolean,
): NodeInterviewMeta {
  const targetKnownStatus =
    Boolean(target.affected) || (!target.isPlaceholder && target.interview?.statusUnknown !== true);
  const dupKnownStatus = Boolean(dup.affected) || (!dup.isPlaceholder && dup.interview?.statusUnknown !== true);
  const statusUnknown = resolveUnknownFlag(
    targetKnownStatus || dupKnownStatus,
    target.interview?.statusUnknown,
    dup.interview?.statusUnknown,
    target.isPlaceholder,
    dup.isPlaceholder,
  );
  const ageUnknown = resolveUnknownFlag(
    hasKnownAge,
    target.interview?.ageUnknown,
    dup.interview?.ageUnknown,
    target.isPlaceholder,
    dup.isPlaceholder,
  );
  const featuresUnknown = resolveUnknownFlag(
    hasKnownFeatures,
    target.interview?.featuresUnknown,
    dup.interview?.featuresUnknown,
    target.isPlaceholder,
    dup.isPlaceholder,
  );

  return {
    ...dup.interview,
    ...target.interview,
    statusUnknown,
    ageUnknown,
    featuresUnknown,
  };
}

function mergeVisualAndGeneticFields(target: PedigreeNode, dup: PedigreeNode): Partial<PedigreeNode> {
  return {
    affectedLevel: target.affectedLevel !== undefined ? target.affectedLevel : dup.affectedLevel,
    insideText: pickString(target.insideText, dup.insideText),
    shading: pickString(target.shading, dup.shading),
    genotype: pickString(target.genotype, dup.genotype),
    genotype2: pickString(target.genotype2, dup.genotype2),
    additionalGenotypes: target.additionalGenotypes?.length ? target.additionalGenotypes : dup.additionalGenotypes,
    color: pickString(target.color, dup.color),
    color2: pickString(target.color2, dup.color2),
    colorQ1: pickString(target.colorQ1, dup.colorQ1),
    colorQ2: pickString(target.colorQ2, dup.colorQ2),
    colorQ3: pickString(target.colorQ3, dup.colorQ3),
    colorQ4: pickString(target.colorQ4, dup.colorQ4),
  };
}

function mergeNodeMetadata(target: PedigreeNode, dup: PedigreeNode): PedigreeNode {
  const mergedFeatures = unionFeatures(target, dup);
  const mergedCondition =
    mergedFeatures.length > 0 ? syncConditionSummary(mergedFeatures) : pickString(target.condition, dup.condition);
  const mergedAge = target.age?.trim() ? target.age : dup.age;
  const mergedDob = pickString(target.dob, dup.dob);
  const notes =
    target.notes?.trim() && dup.notes?.trim() && target.notes.trim() !== dup.notes.trim()
      ? `${target.notes.trim()}\n${dup.notes.trim()}`
      : target.notes || dup.notes;

  return {
    ...target,
    ...mergeVisualAndGeneticFields(target, dup),
    type: target.type !== "unknown" ? target.type : dup.type,
    label: target.label?.trim() ? target.label : dup.label,
    age: mergedAge,
    dob: mergedDob,
    notes,
    affected: Boolean(target.affected || dup.affected),
    deceased: Boolean(target.deceased || dup.deceased),
    carrier: Boolean(target.carrier || dup.carrier),
    proband: Boolean(target.proband || dup.proband),
    adopted: Boolean(target.adopted || dup.adopted),
    stillbirth: Boolean(target.stillbirth || dup.stillbirth) || undefined,
    isPlaceholder: false,
    ...(mergedFeatures.length > 0 ? { features: mergedFeatures } : {}),
    ...(mergedCondition ? { condition: mergedCondition } : {}),
    interview: mergeInterviewMeta(
      target,
      dup,
      mergedFeatures.length > 0 || Boolean(mergedCondition),
      Boolean(mergedAge?.trim() || mergedDob?.trim()),
    ),
  };
}

function rewriteAndDeduplicateEdges(edges: readonly PedigreeEdge[], dupId: string, targetId: string): PedigreeEdge[] {
  const out: PedigreeEdge[] = [];
  const pcIdx = new Map<string, number>();
  const coupleIdx = new Map<string, number>();

  for (const raw of edges) {
    const sourceId = raw.sourceId === dupId ? targetId : raw.sourceId;
    const target = raw.targetId === dupId ? targetId : raw.targetId;
    if (sourceId === target) continue;

    if (raw.type === "parent-child") {
      const key = `${sourceId}->${target}`;
      const existingAt = pcIdx.get(key);
      if (existingAt !== undefined) {
        const existing = out[existingAt]!;
        if (existing.type === "parent-child") {
          const twinGroup = existing.twinGroup ?? raw.twinGroup;
          const twinType = existing.twinType ?? raw.twinType;
          out[existingAt] = {
            ...existing,
            ...(twinGroup ? { twinGroup } : {}),
            ...(twinType ? { twinType } : {}),
          };
        }
        continue;
      }
      pcIdx.set(key, out.length);
      out.push({ ...raw, sourceId, targetId: target });
      continue;
    }

    const pairKey = sourceId < target ? `${sourceId}|${target}` : `${target}|${sourceId}`;
    const existingAt = coupleIdx.get(pairKey);
    if (existingAt !== undefined) {
      if (raw.type === "consanguinity") {
        out[existingAt] = { ...out[existingAt]!, type: "consanguinity" } as PedigreeEdge;
      }
      continue;
    }
    coupleIdx.set(pairKey, out.length);
    out.push({ ...raw, sourceId, targetId: target });
  }
  return out;
}

function buildMergedCanvas(canvas: CanvasData, duplicateId: string, targetId: string): CanvasData {
  const dup = canvas.nodes.find((n) => n.id === duplicateId)!;
  const remainingNodes = canvas.nodes
    .filter((n) => n.id !== duplicateId)
    .map((n) => (n.id === targetId ? mergeNodeMetadata(n, dup) : n));
  const nextEdges = rewriteAndDeduplicateEdges(canvas.edges, duplicateId, targetId);
  const nextAnnotations = canvas.annotations.map((a) => (a.nodeId === duplicateId ? { ...a, nodeId: targetId } : a));
  return { ...canvas, nodes: remainingNodes, edges: nextEdges, annotations: nextAnnotations };
}

function didGenerationsShift(
  prevCanvas: CanvasData,
  nextCanvas: CanvasData,
  nextGenOf: ReadonlyMap<string, number>,
): boolean {
  const prevGenOf = buildGenerations(prevCanvas.nodes, prevCanvas.edges);
  const rowYByGen = new Map<number, number>();
  for (const node of nextCanvas.nodes) {
    const gen = nextGenOf.get(node.id);
    if (gen === undefined) continue;
    if (prevGenOf.get(node.id) !== gen) return true;
    const prevY = rowYByGen.get(gen);
    if (prevY !== undefined && Math.abs(prevY - node.y) > ROW_TOLERANCE) return true;
    rowYByGen.set(gen, node.y);
  }
  const byId = new Map(nextCanvas.nodes.map((n) => [n.id, n]));
  return nextCanvas.edges.some((e) => {
    if (e.type !== "parent-child") return false;
    const parent = byId.get(e.sourceId);
    const child = byId.get(e.targetId);
    return Boolean(parent && child && child.y <= parent.y + ROW_TOLERANCE);
  });
}

/**
 * Atomically merges `duplicateId` into `targetId`, rewriting edges and annotations,
 * combining metadata, deduplicating edges, and re-running layout.
 */
export function mergeNodes(canvas: CanvasData, duplicateId: string, targetId: string): CanvasData {
  if (!validateNodeMerge(canvas, duplicateId, targetId).valid) return canvas;

  const merged = buildMergedCanvas(canvas, duplicateId, targetId);
  const promoted = promoteNodeAndPathToProband(merged, targetId);
  const nextGenOf = buildGenerations(promoted.nodes, promoted.edges);

  if (didGenerationsShift(canvas, promoted, nextGenOf)) {
    return { ...promoted, nodes: computeAutoLayout(promoted.nodes, promoted.edges, true) };
  }

  const pinnedIds = new Set(promoted.nodes.filter((n) => n.pinned).map((n) => n.id));
  const resolved = resolveAndRecenter(
    promoted.nodes,
    promoted.edges,
    pinnedIds.size > 0 ? pinnedIds : undefined,
    nextGenOf,
    undefined,
    undefined,
    NODE_GAP,
    GEN_GRID,
  );
  return { ...promoted, nodes: resolved };
}
