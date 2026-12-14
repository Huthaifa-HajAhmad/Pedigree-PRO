import type { CanvasData, PedigreeEdge, PedigreeFeature, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";
import { buildGenerations, resolveAndRecenter } from "@/lib/layout-engine";

export interface MergeValidationResult {
  valid: boolean;
  reason?: string;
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
  if (dup.isPlaceholder || target.isPlaceholder) {
    return { valid: false, reason: "Cannot merge unasked placeholder nodes." };
  }
  const targetAncestors = collectAncestors(canvas.edges, targetId);
  const dupAncestors = collectAncestors(canvas.edges, duplicateId);
  if (targetAncestors.has(duplicateId) || dupAncestors.has(targetId)) {
    return { valid: false, reason: "Direct ancestor/descendant merge would create a cycle." };
  }
  if (hasParentOverflowAfterRewrite(canvas.edges, duplicateId, targetId)) {
    return { valid: false, reason: "Merge would leave a child with more than 2 biological parents." };
  }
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

function mergeNodeMetadata(target: PedigreeNode, dup: PedigreeNode): PedigreeNode {
  const mergedFeatures = unionFeatures(target, dup);
  const affected = Boolean(target.affected || dup.affected);
  const notes =
    target.notes?.trim() && dup.notes?.trim() && target.notes.trim() !== dup.notes.trim()
      ? `${target.notes.trim()}\n${dup.notes.trim()}`
      : target.notes || dup.notes;

  return {
    ...target,
    type: target.type !== "unknown" ? target.type : dup.type,
    label: target.label?.trim() ? target.label : dup.label,
    age: target.age?.trim() ? target.age : dup.age,
    dob: target.dob || dup.dob,
    notes,
    affected,
    deceased: Boolean(target.deceased || dup.deceased),
    carrier: Boolean(target.carrier || dup.carrier),
    proband: Boolean(target.proband || dup.proband),
    adopted: Boolean(target.adopted || dup.adopted),
    stillbirth: Boolean(target.stillbirth || dup.stillbirth) || undefined,
    isPlaceholder: false,
    ...(mergedFeatures.length > 0
      ? { features: mergedFeatures, condition: syncConditionSummary(mergedFeatures) }
      : target.condition || dup.condition
        ? { condition: target.condition || dup.condition }
        : {}),
    interview: {
      ...dup.interview,
      ...target.interview,
      ...(affected ? { statusUnknown: false } : {}),
    },
  };
}

function rewriteAndDeduplicateEdges(edges: readonly PedigreeEdge[], dupId: string, targetId: string): PedigreeEdge[] {
  const out: PedigreeEdge[] = [];
  const pcKeys = new Set<string>();
  const coupleIdx = new Map<string, number>();

  for (const raw of edges) {
    const sourceId = raw.sourceId === dupId ? targetId : raw.sourceId;
    const target = raw.targetId === dupId ? targetId : raw.targetId;
    if (sourceId === target) continue;

    if (raw.type === "parent-child") {
      const key = `${sourceId}->${target}`;
      if (pcKeys.has(key)) continue;
      pcKeys.add(key);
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

/**
 * Atomically merges `duplicateId` into `targetId`, rewriting edges and annotations,
 * combining metadata, deduplicating edges, and re-running layout.
 */
export function mergeNodes(canvas: CanvasData, duplicateId: string, targetId: string): CanvasData {
  if (!validateNodeMerge(canvas, duplicateId, targetId).valid) return canvas;

  const dup = canvas.nodes.find((n) => n.id === duplicateId)!;
  const remainingNodes = canvas.nodes
    .filter((n) => n.id !== duplicateId)
    .map((n) => (n.id === targetId ? mergeNodeMetadata(n, dup) : n));
  const nextEdges = rewriteAndDeduplicateEdges(canvas.edges, duplicateId, targetId);
  const nextAnnotations = canvas.annotations.map((a) => (a.nodeId === duplicateId ? { ...a, nodeId: targetId } : a));

  const promoted = promoteNodeAndPathToProband(
    { ...canvas, nodes: remainingNodes, edges: nextEdges, annotations: nextAnnotations },
    targetId,
  );
  const genIndexOf = buildGenerations(promoted.nodes, promoted.edges);
  const resolved = resolveAndRecenter(
    promoted.nodes,
    promoted.edges,
    undefined,
    genIndexOf,
    undefined,
    undefined,
    NODE_GAP,
    GEN_GRID,
  );
  return { ...promoted, nodes: resolved };
}
