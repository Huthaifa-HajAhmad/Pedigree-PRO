import { COUPLE_TYPES, getParentIds } from "./consanguinity-lineage";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";

export type LinkOutcome = { ok: true; canvas: CanvasData } | { ok: false; reason: string; canvas: CanvasData };

type ParentStatus = "none" | "placeholder" | "confirmed";

let consSeq = 0;
function nextId(prefix: string): string {
  consSeq += 1;
  return `${prefix}_${Date.now()}_${consSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

function makeAncestor(id: string, type: PedigreeNode["type"]): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 0,
    y: 0,
    isPlaceholder: false,
    interview: { statusUnknown: true },
  };
}

function addParentChildIfMissing(edges: PedigreeEdge[], parentId: string, childId: string): PedigreeEdge[] {
  if (edges.some((e) => e.type === "parent-child" && e.sourceId === parentId && e.targetId === childId)) {
    return edges;
  }
  return [...edges, { id: nextId("e_pc"), type: "parent-child", sourceId: parentId, targetId: childId }];
}

function addCoupleIfMissing(edges: PedigreeEdge[], aId: string, bId: string): PedigreeEdge[] {
  const exists = edges.some(
    (e) =>
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId)),
  );
  if (exists) return edges;
  return [...edges, { id: nextId("e_c"), type: "couple", sourceId: aId, targetId: bId }];
}

/** Upgrades an existing couple edge to `consanguinity`, or inserts a new one if absent. */
export function markCoupleConsanguineous(canvas: CanvasData, aId: string, bId: string): CanvasData {
  let found = false;
  const edges: PedigreeEdge[] = canvas.edges.map((e) => {
    if (
      e.type !== "parent-child" &&
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId))
    ) {
      found = true;
      return { ...e, type: "consanguinity" };
    }
    return e;
  });
  if (!found) {
    edges.push({ id: nextId("e_cons"), type: "consanguinity", sourceId: aId, targetId: bId });
  }
  return { ...canvas, edges };
}

function completeExistingParentPair(
  working: CanvasData,
  existing: readonly string[],
): { canvas: CanvasData; motherId: string; fatherId: string } {
  const byId = new Map(working.nodes.map((n) => [n.id, n]));
  const pNodes = existing.map((id) => byId.get(id)!).filter(Boolean);
  const mother = pNodes.find((n) => n.type === "female") ?? pNodes[1]!;
  const father = pNodes.find((n) => n.id !== mother.id) ?? pNodes[0]!;
  const edges = addCoupleIfMissing(working.edges, father.id, mother.id);
  return { canvas: { ...working, edges }, motherId: mother.id, fatherId: father.id };
}

function addComplementaryParent(
  working: CanvasData,
  childId: string,
  existingId: string,
): { canvas: CanvasData; motherId: string; fatherId: string } {
  const exNode = working.nodes.find((n) => n.id === existingId)!;
  const isMother = exNode.type === "female";
  const newId = nextId("cons_p");
  const newNode = makeAncestor(newId, isMother ? "male" : "female");
  let edges = addParentChildIfMissing(working.edges, newId, childId);
  edges = addCoupleIfMissing(edges, existingId, newId);
  return {
    canvas: { ...working, nodes: [...working.nodes, newNode], edges },
    motherId: isMother ? existingId : newId,
    fatherId: isMother ? newId : existingId,
  };
}

/** Ensures `childId` has a biological mother/father couple on the canvas, creating missing parents. */
export function ensureParents(
  canvas: CanvasData,
  childId: string,
): { canvas: CanvasData; motherId: string; fatherId: string } {
  const working = promoteNodeAndPathToProband(canvas, childId);
  const existing = getParentIds(working.edges, childId);
  if (existing.length >= 2) return completeExistingParentPair(working, existing);
  if (existing.length === 1) return addComplementaryParent(working, childId, existing[0]!);

  const fatherId = nextId("cons_f");
  const motherId = nextId("cons_m");
  const nodes = [...working.nodes, makeAncestor(fatherId, "male"), makeAncestor(motherId, "female")];
  let edges = addCoupleIfMissing(working.edges, fatherId, motherId);
  edges = addParentChildIfMissing(edges, fatherId, childId);
  edges = addParentChildIfMissing(edges, motherId, childId);
  return { canvas: { ...working, nodes, edges }, motherId, fatherId };
}

function classifyParents(canvas: CanvasData, nodeId: string): { ids: string[]; status: ParentStatus } {
  const ids = getParentIds(canvas.edges, nodeId);
  if (ids.length === 0) return { ids, status: "none" };
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const allPlaceholder = ids.every((pid) => byId.get(pid)?.isPlaceholder === true);
  return { ids, status: allPlaceholder ? "placeholder" : "confirmed" };
}

function collectPlaceholderCandidatePool(edges: readonly PedigreeEdge[], oldParentIds: readonly string[]): Set<string> {
  const pool = new Set<string>(oldParentIds);
  const queue = [...oldParentIds];
  for (let i = 0; i < queue.length; i++) {
    for (const pid of getParentIds(edges, queue[i]!)) {
      if (!pool.has(pid)) {
        pool.add(pid);
        queue.push(pid);
      }
    }
  }
  return pool;
}

function hasExternalCouplePartner(
  edges: readonly PedigreeEdge[],
  id: string,
  candidatePool: ReadonlySet<string>,
): boolean {
  return edges.some(
    (e) =>
      COUPLE_TYPES.has(e.type) &&
      ((e.sourceId === id && !candidatePool.has(e.targetId)) || (e.targetId === id && !candidatePool.has(e.sourceId))),
  );
}

function removeOrphanedPlaceholders(canvas: CanvasData, childId: string, oldParentIds: readonly string[]): CanvasData {
  // Disconnect old placeholder parents from childId, then prune orphaned placeholder ancestors.
  const oldSet = new Set(oldParentIds);
  const candidatePool = collectPlaceholderCandidatePool(canvas.edges, oldParentIds);
  let edges = canvas.edges.filter(
    (e) => !(e.type === "parent-child" && e.targetId === childId && oldSet.has(e.sourceId)),
  );
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const removed = new Set<string>();
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of candidatePool) {
      const node = byId.get(id);
      if (removed.has(id) || !node?.isPlaceholder || node.proband) continue;
      const hasChild = edges.some((e) => e.type === "parent-child" && e.sourceId === id);
      if (!hasChild && !hasExternalCouplePartner(edges, id, candidatePool)) {
        removed.add(id);
        edges = edges.filter((e) => e.sourceId !== id && e.targetId !== id);
        progress = true;
      }
    }
  }
  return removed.size === 0
    ? { ...canvas, edges }
    : { ...canvas, nodes: canvas.nodes.filter((n) => !removed.has(n.id)), edges };
}

function attachChildToCouple(canvas: CanvasData, fatherId: string, motherId: string, childId: string): CanvasData {
  let edges = addParentChildIfMissing(canvas.edges, fatherId, childId);
  edges = addParentChildIfMissing(edges, motherId, childId);
  return { ...canvas, edges };
}

function linkNodeToExistingParentPair(
  canvas: CanvasData,
  anchorNodeId: string,
  otherNodeId: string,
  otherStatus: ParentStatus,
  otherParentIds: readonly string[],
): CanvasData {
  const couple = ensureParents(canvas, anchorNodeId);
  const cleaned =
    otherStatus === "placeholder"
      ? removeOrphanedPlaceholders(couple.canvas, otherNodeId, otherParentIds)
      : couple.canvas;
  return attachChildToCouple(cleaned, couple.fatherId, couple.motherId, otherNodeId);
}

function linkConfirmedParentBranches(
  canvas: CanvasData,
  aId: string,
  bId: string,
  pAIds: readonly string[],
  pBIds: readonly string[],
): LinkOutcome {
  const setA = new Set(pAIds);
  const setB = new Set(pBIds);
  if (pAIds.every((id) => setB.has(id))) {
    const couple = ensureParents(canvas, bId);
    return { ok: true, canvas: attachChildToCouple(couple.canvas, couple.fatherId, couple.motherId, aId) };
  }
  if (pBIds.every((id) => setA.has(id))) {
    const couple = ensureParents(canvas, aId);
    return { ok: true, canvas: attachChildToCouple(couple.canvas, couple.fatherId, couple.motherId, bId) };
  }
  return { ok: false, reason: "Cannot link branches: both sides already have different confirmed parents.", canvas };
}

/**
 * Connects `aId` and `bId` under one shared biological parent couple, reusing
 * confirmed parents when compatible, replacing unasked placeholders, or blocking on conflict.
 */
export function linkSiblingsSharingParents(canvas: CanvasData, aId: string, bId: string): LinkOutcome {
  if (aId === bId) {
    return { ok: false, reason: "Cannot link a person as their own sibling.", canvas };
  }
  const pA = classifyParents(canvas, aId);
  const pB = classifyParents(canvas, bId);

  if (pA.status === "confirmed" && pB.status === "confirmed") {
    return linkConfirmedParentBranches(canvas, aId, bId, pA.ids, pB.ids);
  }
  if (pA.status === "confirmed") {
    return { ok: true, canvas: linkNodeToExistingParentPair(canvas, aId, bId, pB.status, pB.ids) };
  }
  if (pB.status === "confirmed" || (pB.ids.length >= 2 && pA.ids.length < 2)) {
    return { ok: true, canvas: linkNodeToExistingParentPair(canvas, bId, aId, pA.status, pA.ids) };
  }
  return { ok: true, canvas: linkNodeToExistingParentPair(canvas, aId, bId, pB.status, pB.ids) };
}

/** Ranks nodes by parent completeness (`0 = none`, `1 = placeholder`, `2 = confirmed`). */
export function parentPriority(canvas: CanvasData, nodeId: string): number {
  const { status } = classifyParents(canvas, nodeId);
  if (status === "none") return 0;
  if (status === "placeholder") return 1;
  return 2;
}

/** Returns true when `aId` and `bId` both have confirmed parents and belong to the same parent pair. */
export function sharesConfirmedParents(canvas: CanvasData, aId: string, bId: string): boolean {
  const pA = classifyParents(canvas, aId);
  const pB = classifyParents(canvas, bId);
  if (pA.status !== "confirmed" || pB.status !== "confirmed") return false;
  const setA = new Set(pA.ids);
  const setB = new Set(pB.ids);
  return pA.ids.every((id) => setB.has(id)) || pB.ids.every((id) => setA.has(id));
}
