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
): { side?: "maternal" | "paternal"; unambiguous: boolean } {
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const pids = getParentIds(canvas.edges, partnerId);
  if (pids.length === 0) return { unambiguous: false };

  const parents = pids.map((id) => byId.get(id));
  const mother = parents.find((n) => n?.type === "female");
  const father = parents.find((n) => n?.type === "male");
  if (pids.length === 1) return resolveSingleParentSide(mother, father);

  const matGp = mother ? getParentIds(canvas.edges, mother.id).length > 0 : false;
  const patGp = father ? getParentIds(canvas.edges, father.id).length > 0 : false;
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
