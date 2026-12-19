import type {
  CanvasData,
  CoupleEdgeType,
  NodeInterviewMeta,
  PedigreeEdge,
  PedigreeFeature,
  PedigreeNode,
} from "@/features/pedigree-editor/canvas/types";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";

function pickString(primary?: string, fallback?: string): string | undefined {
  if (primary?.trim()) return primary;
  if (fallback?.trim()) return fallback;
  return undefined;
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

function hasKnownAffectedStatus(node: PedigreeNode): boolean {
  return node.affected === true || node.interview?.statusUnknown === false;
}

function resolveMergedStatusUnknown(target: PedigreeNode, dup: PedigreeNode): boolean | undefined {
  if (hasKnownAffectedStatus(target) || hasKnownAffectedStatus(dup)) return false;
  if (target.interview?.statusUnknown === true || dup.interview?.statusUnknown === true) return true;
  return undefined;
}

function mergeInterviewMeta(
  target: PedigreeNode,
  dup: PedigreeNode,
  hasKnownFeatures: boolean,
  hasKnownAge: boolean,
  survivorHasParents: boolean,
  mergedType: PedigreeNode["type"],
): NodeInterviewMeta {
  const statusUnknown = resolveMergedStatusUnknown(target, dup);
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

  const meta: NodeInterviewMeta = {
    ...dup.interview,
    ...target.interview,
    ageUnknown,
    featuresUnknown,
  };
  if (statusUnknown === undefined) {
    delete meta.statusUnknown;
  } else {
    meta.statusUnknown = statusUnknown;
  }
  if (target.interview?.statusAsked || dup.interview?.statusAsked) {
    meta.statusAsked = true;
  }
  if (mergedType !== "unknown") {
    delete meta.sexUnknown;
  } else if (target.interview?.sexUnknown || dup.interview?.sexUnknown) {
    meta.sexUnknown = true;
  }
  if (survivorHasParents) {
    delete meta.parentsUnknown;
  }
  return meta;
}

function mergeAdditionalGenotypes(target: PedigreeNode, dup: PedigreeNode): string[] | undefined {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const g of [...(target.additionalGenotypes ?? []), ...(dup.additionalGenotypes ?? [])]) {
    if (!seen.has(g)) {
      seen.add(g);
      merged.push(g);
    }
  }
  return merged.length > 0 ? merged : undefined;
}

function mergeAffectedLevel(target: PedigreeNode, dup: PedigreeNode): number | undefined {
  const fromAffected = [target, dup]
    .filter((n) => n.affected && n.affectedLevel !== undefined)
    .map((n) => n.affectedLevel!);
  if (fromAffected.length > 0) return Math.max(...fromAffected);
  if (target.affected || dup.affected) return undefined;
  const fallback = [target.affectedLevel, dup.affectedLevel].filter((v): v is number => v !== undefined);
  return fallback.length > 0 ? Math.max(...fallback) : undefined;
}

function mergeVisualAndGeneticFields(target: PedigreeNode, dup: PedigreeNode): Partial<PedigreeNode> {
  return {
    affectedLevel: mergeAffectedLevel(target, dup),
    insideText: pickString(target.insideText, dup.insideText),
    shading: pickString(target.shading, dup.shading),
    genotype: pickString(target.genotype, dup.genotype),
    genotype2: pickString(target.genotype2, dup.genotype2),
    additionalGenotypes: mergeAdditionalGenotypes(target, dup),
    color: pickString(target.color, dup.color),
    color2: pickString(target.color2, dup.color2),
    colorQ1: pickString(target.colorQ1, dup.colorQ1),
    colorQ2: pickString(target.colorQ2, dup.colorQ2),
    colorQ3: pickString(target.colorQ3, dup.colorQ3),
    colorQ4: pickString(target.colorQ4, dup.colorQ4),
  };
}

function mergeNotes(targetNotes?: string, dupNotes?: string): string | undefined {
  const t = targetNotes?.trim();
  const d = dupNotes?.trim();
  if (t && d && t !== d) return `${t}\n${d}`;
  return targetNotes || dupNotes;
}

function mergeBooleanFlags(target: PedigreeNode, dup: PedigreeNode): Partial<PedigreeNode> {
  return {
    affected: Boolean(target.affected || dup.affected),
    deceased: Boolean(target.deceased || dup.deceased),
    carrier: Boolean(target.carrier || dup.carrier),
    proband: Boolean(target.proband || dup.proband),
    adopted: Boolean(target.adopted || dup.adopted),
    stillbirth: Boolean(target.stillbirth || dup.stillbirth) || undefined,
    isPlaceholder: false,
  };
}

function mergeNodeMetadata(target: PedigreeNode, dup: PedigreeNode, survivorHasParents: boolean): PedigreeNode {
  const mergedFeatures = unionFeatures(target, dup);
  const mergedCondition =
    mergedFeatures.length > 0 ? syncConditionSummary(mergedFeatures) : pickString(target.condition, dup.condition);
  const mergedAge = target.age?.trim() ? target.age : dup.age;
  const mergedDob = pickString(target.dob, dup.dob);

  const mergedType = target.type !== "unknown" ? target.type : dup.type;

  return {
    ...target,
    ...mergeVisualAndGeneticFields(target, dup),
    ...mergeBooleanFlags(target, dup),
    type: mergedType,
    label: target.label?.trim() ? target.label : dup.label,
    age: mergedAge,
    dob: mergedDob,
    notes: mergeNotes(target.notes, dup.notes),
    ...(mergedFeatures.length > 0 ? { features: mergedFeatures } : {}),
    ...(mergedCondition ? { condition: mergedCondition } : {}),
    interview: mergeInterviewMeta(
      target,
      dup,
      mergedFeatures.length > 0 || Boolean(mergedCondition),
      Boolean(mergedAge?.trim() || mergedDob?.trim()),
      survivorHasParents,
      mergedType,
    ),
  };
}

function appendParentChildEdge(
  out: PedigreeEdge[],
  pcIdx: Map<string, number>,
  raw: Extract<PedigreeEdge, { type: "parent-child" }>,
  sourceId: string,
  targetId: string,
): void {
  const key = `${sourceId}->${targetId}`;
  const existingAt = pcIdx.get(key);
  if (existingAt === undefined) {
    pcIdx.set(key, out.length);
    out.push({ ...raw, sourceId, targetId });
    return;
  }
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
}

const COUPLE_TYPE_RANK: Record<CoupleEdgeType, number> = {
  couple: 0,
  divorced: 1,
  separated: 1,
  consanguinity: 2,
};

function appendCoupleEdge(
  out: PedigreeEdge[],
  coupleIdx: Map<string, number>,
  raw: Exclude<PedigreeEdge, { type: "parent-child" }>,
  sourceId: string,
  targetId: string,
): void {
  const pairKey = sourceId < targetId ? `${sourceId}|${targetId}` : `${targetId}|${sourceId}`;
  const existingAt = coupleIdx.get(pairKey);
  if (existingAt === undefined) {
    coupleIdx.set(pairKey, out.length);
    out.push({ ...raw, sourceId, targetId });
    return;
  }
  const existing = out[existingAt]!;
  if (existing.type !== "parent-child" && COUPLE_TYPE_RANK[raw.type] > COUPLE_TYPE_RANK[existing.type]) {
    out[existingAt] = { ...existing, type: raw.type };
  }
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
      appendParentChildEdge(out, pcIdx, raw, sourceId, target);
    } else {
      appendCoupleEdge(out, coupleIdx, raw, sourceId, target);
    }
  }
  return out;
}

/** Combines `duplicateId` into `targetId` across nodes, edges, and annotations without relayout. */
export function buildMergedCanvas(canvas: CanvasData, duplicateId: string, targetId: string): CanvasData {
  const dup = canvas.nodes.find((n) => n.id === duplicateId)!;
  const nextEdges = rewriteAndDeduplicateEdges(canvas.edges, duplicateId, targetId);
  const survivorHasParents = nextEdges.some((e) => e.type === "parent-child" && e.targetId === targetId);
  const remainingNodes = canvas.nodes
    .filter((n) => n.id !== duplicateId)
    .map((n) => (n.id === targetId ? mergeNodeMetadata(n, dup, survivorHasParents) : n));
  const nextAnnotations = canvas.annotations.map((a) => (a.nodeId === duplicateId ? { ...a, nodeId: targetId } : a));
  return { ...canvas, nodes: remainingNodes, edges: nextEdges, annotations: nextAnnotations };
}
