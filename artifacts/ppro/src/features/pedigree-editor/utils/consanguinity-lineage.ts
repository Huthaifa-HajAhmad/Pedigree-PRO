import type { CanvasData, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { getEffectivePlaceholderIds } from "@/lib/placeholderFilter";

export interface CoupleLineageAnalysis {
  partnerAId: string;
  partnerBId: string;
  needsSideFollowUp: boolean;
  inferredSide?: "maternal" | "paternal";
  anchoredPartnerId?: string;
  needsOlderGenFollowUp: boolean;
  inferredOlderPartnerId?: string;
}

export const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

/** Returns the IDs of all direct biological parents of `nodeId`. */
export function getParentIds(edges: readonly PedigreeEdge[], nodeId: string): string[] {
  return edges.filter((e) => e.type === "parent-child" && e.targetId === nodeId).map((e) => e.sourceId);
}

function buildParentsByChild(edges: readonly PedigreeEdge[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const e of edges) {
    if (e.type !== "parent-child") continue;
    let list = map.get(e.targetId);
    if (!list) {
      list = [];
      map.set(e.targetId, list);
    }
    list.push(e.sourceId);
  }
  return map;
}

function maxAncestorDepth(
  parentsByChild: Map<string, string[]>,
  nodeId: string,
  depthMemo: Map<string, number>,
  visiting: Set<string>,
): number {
  const cached = depthMemo.get(nodeId);
  if (cached !== undefined) return cached;
  if (visiting.has(nodeId)) return 0;

  const pids = parentsByChild.get(nodeId);
  if (!pids || pids.length === 0) {
    depthMemo.set(nodeId, 0);
    return 0;
  }

  visiting.add(nodeId);
  let best = 0;
  for (const pid of pids) {
    const d = 1 + maxAncestorDepth(parentsByChild, pid, depthMemo, visiting);
    if (d > best) best = d;
  }
  visiting.delete(nodeId);
  depthMemo.set(nodeId, best);
  return best;
}

/**
 * Computes minimum ancestor distances along non-placeholder parent-child edges so
 * older-generation inference relies only on connected shared ancestors, never placeholders.
 */
function collectConfirmedAncestorDepths(
  parentsByChild: Map<string, string[]>,
  startId: string,
  effectivePlaceholders: ReadonlySet<string>,
): Map<string, number> {
  const depths = new Map<string, number>();
  const queue: Array<{ id: string; depth: number }> = [];
  for (const pid of parentsByChild.get(startId) ?? []) {
    if (!effectivePlaceholders.has(pid)) {
      depths.set(pid, 1);
      queue.push({ id: pid, depth: 1 });
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const { id, depth } = queue[i]!;
    for (const pid of parentsByChild.get(id) ?? []) {
      if (effectivePlaceholders.has(pid) || depths.has(pid)) continue;
      depths.set(pid, depth + 1);
      queue.push({ id: pid, depth: depth + 1 });
    }
  }
  return depths;
}

function inferOlderFromSharedAncestors(
  canvas: CanvasData,
  parentsByChild: Map<string, string[]>,
  partnerAId: string,
  partnerBId: string,
): string | undefined {
  const effectivePh = getEffectivePlaceholderIds(canvas.nodes, canvas.edges);
  const depthsA = collectConfirmedAncestorDepths(parentsByChild, partnerAId, effectivePh);
  const depthsB = collectConfirmedAncestorDepths(parentsByChild, partnerBId, effectivePh);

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

function resolveSingleParentSide(
  mother: { id: string } | undefined,
  father: { id: string } | undefined,
): { side?: "maternal" | "paternal"; unambiguous: boolean } {
  if (mother) return { side: "maternal", unambiguous: true };
  if (father) return { side: "paternal", unambiguous: true };
  return { unambiguous: false };
}

/**
 * Evaluates whether a single partner has an unambiguous maternal or paternal branch
 * based on existing parents and grandparents.
 */
export function analyzePartnerSide(
  canvas: CanvasData,
  partnerId: string,
  prebuiltParentsByChild?: Map<string, string[]>,
): { side?: "maternal" | "paternal"; unambiguous: boolean } {
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const parentsByChild = prebuiltParentsByChild ?? buildParentsByChild(canvas.edges);
  const pids = parentsByChild.get(partnerId) ?? [];
  if (pids.length === 0) return { unambiguous: false };

  const parents = pids.map((id) => byId.get(id));
  const mother = parents.find((n) => n?.type === "female");
  const father = parents.find((n) => n?.type === "male");
  if (pids.length === 1) return resolveSingleParentSide(mother, father);

  const matGp = mother ? (parentsByChild.get(mother.id)?.length ?? 0) > 0 : false;
  const patGp = father ? (parentsByChild.get(father.id)?.length ?? 0) > 0 : false;
  if (matGp === patGp) return { unambiguous: false };
  return { side: matGp ? "maternal" : "paternal", unambiguous: true };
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
  const parentsByChild = buildParentsByChild(canvas.edges);
  const depthMemo = new Map<string, number>();
  const visiting = new Set<string>();
  const depthA = maxAncestorDepth(parentsByChild, partnerAId, depthMemo, visiting);
  const depthB = maxAncestorDepth(parentsByChild, partnerBId, depthMemo, visiting);
  const anchoredPartnerId = depthA >= depthB ? partnerAId : partnerBId;

  const sideInfo = analyzePartnerSide(canvas, anchoredPartnerId, parentsByChild);
  const inferredOlderPartnerId = inferOlderFromSharedAncestors(canvas, parentsByChild, partnerAId, partnerBId);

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
