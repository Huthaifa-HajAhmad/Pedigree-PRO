import { applyInterviewClinicalStatus, deriveRoleLabelMap, getInterviewClinicalStatus } from "./interview-status";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import {
  tryApplyCoupleRelationship,
  type CoupleRelationshipKind,
  type CoupleRelationshipOptions,
} from "@/features/pedigree-editor/utils/consanguinity-builder";
import { getNodeFeatures } from "@/features/pedigree-editor/utils/features";
import {
  createFounderParentPair,
  finalizeInterviewLayout,
  makeInterviewPerson,
  nextInterviewId,
} from "@/features/pedigree-editor/utils/interview-mutations";
import { makeSiblingSpace, siblingInsertX } from "@/features/pedigree-editor/utils/sibling-space";
import { calculateKinship, createKinshipEvaluator } from "@/lib/inbreeding";
import { buildGenerations } from "@/lib/layout-shared";
import { stripPlaceholders } from "@/lib/placeholderFilter";

const MAX_SIBLING_BATCH = 8;

/**
 * Adds `count` full siblings (`1..8`) in a single atomic layout pass and single undo step.
 */
export function addInterviewSiblingsBatch(
  canvas: CanvasData,
  sourceId: string,
  sex: "female" | "male",
  count: number,
): { canvas: CanvasData; createdIds: string[] } {
  const safeCount = Math.max(1, Math.min(MAX_SIBLING_BATCH, Math.round(count)));
  const source = canvas.nodes.find((n) => n.id === sourceId);
  if (!source) return { canvas, createdIds: [] };

  const working = promoteNodeAndPathToProband(canvas, sourceId);
  const parentIds = working.edges
    .filter((e) => e.type === "parent-child" && e.targetId === sourceId)
    .map((e) => e.sourceId);

  let addedParentNodes: PedigreeNode[] = [];
  let addedParentEdges: PedigreeEdge[] = [];
  let siblingParentIds = parentIds;

  if (parentIds.length === 0) {
    const pair = createFounderParentPair(working, source);
    addedParentNodes = pair.nodes;
    addedParentEdges = pair.edges;
    siblingParentIds = pair.parentIds;
  }

  const baseX = siblingInsertX(working, source);
  const shiftedNodes = makeSiblingSpace(working, sourceId, baseX, NODE_GAP * safeCount);

  const createdIds: string[] = [];
  const newNodes: PedigreeNode[] = [];
  const newEdges: PedigreeEdge[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    const siblingId = nextInterviewId("fi_sib");
    createdIds.push(siblingId);
    newNodes.push(makeInterviewPerson(siblingId, sex, baseX + i * NODE_GAP, source.y, false));
    for (const pid of siblingParentIds) {
      newEdges.push({
        id: nextInterviewId("e_pc"),
        type: "parent-child",
        sourceId: pid,
        targetId: siblingId,
      });
    }
  }

  return {
    createdIds,
    canvas: finalizeInterviewLayout(
      [...shiftedNodes, ...addedParentNodes, ...newNodes],
      [...working.edges, ...addedParentEdges, ...newEdges],
      working,
    ),
  };
}

/**
 * Lists sibling IDs sharing biological parents with `sourceId` whose clinical status is still `not_asked`.
 */
export function getUnaskedSiblingIds(canvas: CanvasData, sourceId: string): string[] {
  const parentsByChild = new Map<string, string[]>();
  for (const e of canvas.edges) {
    if (e.type !== "parent-child") continue;
    const list = parentsByChild.get(e.targetId) ?? [];
    if (!list.includes(e.sourceId)) list.push(e.sourceId);
    parentsByChild.set(e.targetId, list);
  }
  const sourceParents = parentsByChild.get(sourceId) ?? [];
  if (sourceParents.length === 0) return [];

  // Require an identical parent pair (full siblings) so half-siblings are never implicitly marked healthy.
  const siblingIds = new Set<string>();
  for (const [cid, candParents] of parentsByChild.entries()) {
    if (cid === sourceId) continue;
    if (candParents.length === sourceParents.length && sourceParents.every((pid) => candParents.includes(pid))) {
      siblingIds.add(cid);
    }
  }

  return canvas.nodes
    .filter((n) => siblingIds.has(n.id) && getInterviewClinicalStatus(n) === "not_asked")
    .map((n) => n.id);
}

/**
 * Confirms all `not_asked` siblings of `sourceId` as `unaffected` in a single atomic update.
 */
export function markUnaskedSiblingsUnaffected(
  canvas: CanvasData,
  sourceId: string,
): { canvas: CanvasData; updatedIds: string[] } {
  const unaskedIds = getUnaskedSiblingIds(canvas, sourceId);
  if (unaskedIds.length === 0) return { canvas, updatedIds: [] };

  const targetSet = new Set(unaskedIds);
  let working = promoteNodeAndPathToProband(canvas, sourceId);
  working = {
    ...working,
    nodes: working.nodes.map((n) => (targetSet.has(n.id) ? applyInterviewClinicalStatus(n, "unaffected") : n)),
  };
  return {
    canvas: syncPlaceholderFlags(working),
    updatedIds: unaskedIds,
  };
}

const KNOWN_FRACTIONS: Array<[number, string]> = [
  [0.25, "1/4"],
  [0.125, "1/8"],
  [0.0625, "1/16"],
  [0.03125, "1/32"],
  [0.015625, "1/64"],
  [0.0078125, "1/128"],
];

/**
 * Formats an inbreeding or kinship coefficient into standard clinical fraction notation when exact.
 */
export function formatInbreedingFraction(f: number): string {
  if (!(f > 0)) return "0";
  for (const [val, label] of KNOWN_FRACTIONS) {
    if (Math.abs(f - val) < 1e-6) return label;
  }
  // Never round a real, tiny coefficient down to a misleading "0".
  if (f < 0.0001) return "<0.0001";
  return f.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
}

/**
 * Computes the union badge label for a couple bar (`F = 1/16`, `Related =`, or `Related?`).
 */
export function computeCoupleKinshipBadge(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
  edgeType: PedigreeEdge["type"],
  evaluator?: ReturnType<typeof createKinshipEvaluator>,
): { f: number; label: string; isConsanguineous: boolean } {
  const f = evaluator
    ? evaluator.phi(partnerAId, partnerBId)
    : calculateKinship(partnerAId, partnerBId, canvas.nodes, canvas.edges);
  if (f > 0) {
    return { f, label: `F = ${formatInbreedingFraction(f)}`, isConsanguineous: true };
  }
  if (edgeType === "consanguinity") {
    return { f: 0, label: "Related =", isConsanguineous: true };
  }
  return { f: 0, label: "Related?", isConsanguineous: false };
}

export interface ConsanguinityPreviewResult {
  ok: boolean;
  reason?: string;
  ghostNodes: PedigreeNode[];
  ghostEdges: PedigreeEdge[];
  f: number;
  fLabel: string;
}

/**
 * Computes live translucent ghost ancestors and linking edges for hovering a Loom preset.
 */
export function computeConsanguinityPreview(
  canvas: CanvasData,
  partnerAId: string,
  partnerBId: string,
  kind: CoupleRelationshipKind,
  options: CoupleRelationshipOptions = {},
): ConsanguinityPreviewResult {
  const res = tryApplyCoupleRelationship(canvas, partnerAId, partnerBId, kind, options);
  if (!res.ok) {
    return { ok: false, reason: res.reason, ghostNodes: [], ghostEdges: [], f: 0, fLabel: "" };
  }

  const prevNodesById = new Map(canvas.nodes.map((n) => [n.id, n]));
  const prevEdgesById = new Map(canvas.edges.map((e) => [e.id, e]));

  const ghostNodes = res.canvas.nodes.filter((n) => {
    const prev = prevNodesById.get(n.id);
    return !prev || (Boolean(prev.isPlaceholder) && !n.isPlaceholder);
  });

  const ghostEdges = res.canvas.edges.filter((e) => {
    const prev = prevEdgesById.get(e.id);
    return !prev || (prev.type !== "consanguinity" && e.type === "consanguinity");
  });

  const f = calculateKinship(partnerAId, partnerBId, res.canvas.nodes, res.canvas.edges);
  const fLabel = f > 0 ? `F = ${formatInbreedingFraction(f)}` : "Related =";

  return { ok: true, ghostNodes, ghostEdges, f, fLabel };
}

export interface InterviewSummaryMetrics {
  generationCount: number;
  confirmedCount: number;
  affectedCount: number;
  unknownCount: number;
  consanguinityLoops: Array<{ label: string; f: number; fLabel: string }>;
  phenotypes: string[];
  skippedCount: number;
}

const COUPLE_EDGE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

/**
 * Computes end-of-interview executive clinical summary metrics over non-placeholder relatives.
 */
export function computeInterviewSummary(canvas: CanvasData, skippedCount: number): InterviewSummaryMetrics {
  const stripped = stripPlaceholders(canvas.nodes, canvas.edges);
  const genOf = buildGenerations(stripped.nodes, stripped.edges);
  const genSet = new Set<number>(genOf.values());

  let confirmedCount = 0;
  let affectedCount = 0;
  let unknownCount = 0;
  const phenotypeSet = new Set<string>();

  for (const node of stripped.nodes) {
    const status = getInterviewClinicalStatus(node);
    if (status !== "not_asked") confirmedCount += 1;
    if (status === "affected") affectedCount += 1;
    else if (status === "unknown") unknownCount += 1;

    for (const feat of getNodeFeatures(node)) {
      if (feat.text.trim()) phenotypeSet.add(feat.text.trim());
    }
  }

  const evaluator = createKinshipEvaluator(stripped.nodes, stripped.edges, { preStripped: true });
  const byId = new Map(stripped.nodes.map((n) => [n.id, n]));
  const roleLabels = deriveRoleLabelMap({ ...canvas, nodes: stripped.nodes, edges: stripped.edges });
  const seenCouples = new Set<string>();
  const consanguinityLoops: Array<{ label: string; f: number; fLabel: string }> = [];

  for (const edge of stripped.edges) {
    if (!COUPLE_EDGE_TYPES.has(edge.type)) continue;
    const pairKey =
      edge.sourceId < edge.targetId ? `${edge.sourceId}|${edge.targetId}` : `${edge.targetId}|${edge.sourceId}`;
    if (seenCouples.has(pairKey)) continue;
    seenCouples.add(pairKey);

    const f = evaluator.phi(edge.sourceId, edge.targetId);
    if (f > 0 || edge.type === "consanguinity") {
      const nameA = byId.get(edge.sourceId)?.label?.trim() || roleLabels.get(edge.sourceId) || "Partner A";
      const nameB = byId.get(edge.targetId)?.label?.trim() || roleLabels.get(edge.targetId) || "Partner B";
      consanguinityLoops.push({
        label: `${nameA} × ${nameB}`,
        f,
        fLabel: f > 0 ? `F = ${formatInbreedingFraction(f)}` : "Related =",
      });
    }
  }

  return {
    generationCount: genSet.size,
    confirmedCount,
    affectedCount,
    unknownCount,
    consanguinityLoops,
    phenotypes: [...phenotypeSet],
    skippedCount,
  };
}
