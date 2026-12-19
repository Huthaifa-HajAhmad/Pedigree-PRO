import { deriveFamilyBlocks, type FamilyBlock, type FamilyBlockItem, type FamilyBlockKey } from "./family-blocks";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband, syncPlaceholderFlags } from "@/features/pedigree-editor/utils/base-family";
import {
  buildGenerations,
  computeNewChildX,
  makeSpaceAtX,
  resolveAndRecenter,
  ROW_TOLERANCE,
} from "@/lib/layout-engine";
import { resolveTargetGenerationY } from "@/lib/layout-shared";
import { makeSiblingSpace, siblingInsertX } from "./sibling-space";

export { deriveFamilyBlocks, type FamilyBlock, type FamilyBlockItem, type FamilyBlockKey };

const COUPLE_TYPES = new Set(["couple", "consanguinity", "divorced", "separated"]);

let idSeq = 0;
export function nextInterviewId(prefix: string): string {
  idSeq += 1;
  return `${prefix}_${Date.now()}_${idSeq}_${Math.random().toString(36).slice(2, 6)}`;
}
const nextId = nextInterviewId;

export function makeInterviewPerson(
  id: string,
  type: PedigreeNode["type"],
  x: number,
  y: number,
  statusUnknown = false,
): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x,
    y,
    isPlaceholder: false,
    ...(statusUnknown ? { interview: { statusUnknown: true } } : {}),
  };
}
const makePerson = makeInterviewPerson;

function oppositeSex(type: PedigreeNode["type"]): PedigreeNode["type"] {
  if (type === "male") return "female";
  if (type === "female") return "male";
  return "unknown";
}

function getPartnerIds(edges: readonly PedigreeEdge[], nodeId: string): string[] {
  const result: string[] = [];
  for (const e of edges) {
    if (!COUPLE_TYPES.has(e.type)) continue;
    if (e.sourceId === nodeId && !result.includes(e.targetId)) result.push(e.targetId);
    else if (e.targetId === nodeId && !result.includes(e.sourceId)) result.push(e.sourceId);
  }
  return result;
}

/** `affected` limits which households may move; without it the whole pedigree can. */
export function finalizeInterviewLayout(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  canvas: CanvasData,
  affected?: Set<string>,
): CanvasData {
  const genIndexOf = buildGenerations(nodes, edges);
  let resolved = resolveAndRecenter(nodes, edges, undefined, genIndexOf, undefined, affected, NODE_GAP, GEN_GRID);
  const minY = resolved.reduce((min, n) => Math.min(min, n.y), Infinity);
  if (Number.isFinite(minY) && minY < GEN_GRID) {
    const shiftY = GEN_GRID - minY;
    resolved = resolved.map((n) => ({ ...n, y: n.y + shiftY }));
  }
  return syncPlaceholderFlags({ ...canvas, nodes: resolved, edges });
}
const finalizeLayout = finalizeInterviewLayout;

function findClearParentX(nodes: readonly PedigreeNode[], desiredX: number, parentY: number): number {
  const rowNodes = nodes.filter((n) => Math.abs(n.y - parentY) < ROW_TOLERANCE);
  let testX = Math.max(GEN_GRID, desiredX);
  let blocked = true;
  while (blocked) {
    blocked = false;
    for (const n of rowNodes) {
      if (Math.abs(n.x - testX) < NODE_GAP - 0.05 || Math.abs(n.x - (testX + NODE_GAP)) < NODE_GAP - 0.05) {
        blocked = true;
        testX += NODE_GAP;
        break;
      }
    }
  }
  return testX;
}

export function createFounderParentPair(
  canvas: CanvasData,
  child: PedigreeNode,
): { nodes: PedigreeNode[]; edges: PedigreeEdge[]; parentIds: [string, string] } {
  const parentY = resolveTargetGenerationY(canvas.nodes, canvas.edges, child, -1, GEN_GRID);
  const fatherX = findClearParentX(canvas.nodes, child.x - NODE_GAP / 2, parentY);
  const fid = nextId("fi_f");
  const mid = nextId("fi_m");
  const father = makePerson(fid, "male", fatherX, parentY, true);
  const mother = makePerson(mid, "female", fatherX + NODE_GAP, parentY, true);
  const edges: PedigreeEdge[] = [
    { id: nextId("e_c"), type: "couple", sourceId: fid, targetId: mid },
    { id: nextId("e_pc"), type: "parent-child", sourceId: fid, targetId: child.id },
    { id: nextId("e_pc"), type: "parent-child", sourceId: mid, targetId: child.id },
  ];
  return { nodes: [father, mother], edges, parentIds: [fid, mid] };
}

/**
 * Adds a sister or brother directly without opening `AddSiblingDialog`.
 * Founders receive real (`isPlaceholder: false`) parents with `statusUnknown: true`.
 */
export function addInterviewSibling(
  canvas: CanvasData,
  sourceId: string,
  sex: "female" | "male",
): { canvas: CanvasData; createdId: string } {
  const source = canvas.nodes.find((n) => n.id === sourceId);
  if (!source) return { canvas, createdId: "" };

  // Promote the source person (and any placeholder path to confirmed relatives)
  // even when adding a sibling to a founder such as a base-family grandparent.
  const working = promoteNodeAndPathToProband(canvas, sourceId);
  const parentIds = working.edges
    .filter((e) => e.type === "parent-child" && e.targetId === sourceId)
    .map((e) => e.sourceId);

  let addedNodes: PedigreeNode[] = [];
  let addedEdges: PedigreeEdge[] = [];
  let siblingParentIds = parentIds;

  if (parentIds.length === 0) {
    const pair = createFounderParentPair(working, source);
    addedNodes = pair.nodes;
    addedEdges = pair.edges;
    siblingParentIds = pair.parentIds;
  }

  const siblingId = nextId("fi_sib");
  const sibX = siblingInsertX(working, source);
  const shiftedNodes = makeSiblingSpace(working, sourceId, sibX, NODE_GAP);
  const newSibling = makePerson(siblingId, sex, sibX, source.y, false);
  const sibEdges: PedigreeEdge[] = siblingParentIds.map((pid) => ({
    id: nextId("e_pc"),
    type: "parent-child",
    sourceId: pid,
    targetId: siblingId,
  }));

  return {
    createdId: siblingId,
    canvas: finalizeLayout(
      [...shiftedNodes, ...addedNodes, newSibling],
      [...working.edges, ...addedEdges, ...sibEdges],
      working,
    ),
  };
}

function pickPartnerDirection(canvas: CanvasData, source: PedigreeNode, existingPartners: string[]): 1 | -1 {
  let dir: 1 | -1 = source.type === "female" ? -1 : 1;
  if (existingPartners.length > 0) {
    const firstPartner = canvas.nodes.find((n) => n.id === existingPartners[0]);
    if (firstPartner) {
      const partnerOnRight = firstPartner.x > source.x;
      if ((partnerOnRight && dir > 0) || (!partnerOnRight && dir < 0)) {
        dir = dir > 0 ? -1 : 1;
      }
    }
  }
  return dir;
}

/**
 * Adds a partner directly for any node (including `"unknown"` sex) and
 * supports multiple partners for half-sibling workflows.
 */
export function addInterviewPartner(canvas: CanvasData, sourceId: string): { canvas: CanvasData; createdId: string } {
  const working = promoteNodeAndPathToProband(canvas, sourceId);
  const source = working.nodes.find((n) => n.id === sourceId);
  if (!source) return { canvas, createdId: "" };

  const existingPartners = getPartnerIds(working.edges, sourceId);
  const dir = pickPartnerDirection(working, source, existingPartners);
  const gap = existingPartners.length > 0 ? Math.round(NODE_GAP * 1.5) : NODE_GAP;
  const insertX = dir > 0 ? source.x + gap : source.x;
  const shiftedNodes = makeSpaceAtX(working.nodes, insertX, gap);

  const partnerId = nextId("fi_sp");
  const partner = makePerson(partnerId, oppositeSex(source.type), insertX, source.y, false);
  const edge: PedigreeEdge = { id: nextId("e_c"), type: "couple", sourceId, targetId: partnerId };

  return {
    createdId: partnerId,
    canvas: finalizeLayout([...shiftedNodes, partner], [...working.edges, edge], working),
  };
}

/**
 * Adds missing biological parents (up to 2) for a node; no-op when 2 already exist.
 */
export function addInterviewParents(
  canvas: CanvasData,
  sourceId: string,
): { canvas: CanvasData; createdIds: string[] } {
  const existingParents = canvas.edges
    .filter((e) => e.type === "parent-child" && e.targetId === sourceId)
    .map((e) => e.sourceId);
  if (existingParents.length >= 2) return { canvas, createdIds: [] };

  const working = promoteNodeAndPathToProband(canvas, sourceId);
  const source = working.nodes.find((n) => n.id === sourceId);
  if (!source) return { canvas, createdIds: [] };

  const parentY = resolveTargetGenerationY(working.nodes, working.edges, source, -1, GEN_GRID);
  if (existingParents.length === 1) {
    const existing = working.nodes.find((n) => n.id === existingParents[0]);
    const newSex: PedigreeNode["type"] = existing?.type === "male" ? "female" : "male";
    const pid = nextId("fi_p");
    const px = findClearParentX(working.nodes, (existing?.x ?? source.x) + NODE_GAP, parentY);
    const parentNode = makePerson(pid, newSex, px, parentY, false);
    const newEdges: PedigreeEdge[] = [
      { id: nextId("e_pc"), type: "parent-child", sourceId: pid, targetId: sourceId },
      ...(existing ? [{ id: nextId("e_c"), type: "couple" as const, sourceId: existing.id, targetId: pid }] : []),
    ];
    return {
      createdIds: [pid],
      canvas: finalizeLayout([...working.nodes, parentNode], [...working.edges, ...newEdges], working),
    };
  }

  const fatherX = findClearParentX(working.nodes, source.x - NODE_GAP / 2, parentY);
  const fid = nextId("fi_f");
  const mid = nextId("fi_m");
  const father = makePerson(fid, "male", fatherX, parentY, false);
  const mother = makePerson(mid, "female", fatherX + NODE_GAP, parentY, false);
  const newEdges: PedigreeEdge[] = [
    { id: nextId("e_c"), type: "couple", sourceId: fid, targetId: mid },
    { id: nextId("e_pc"), type: "parent-child", sourceId: fid, targetId: sourceId },
    { id: nextId("e_pc"), type: "parent-child", sourceId: mid, targetId: sourceId },
  ];
  return {
    createdIds: [fid, mid],
    canvas: finalizeLayout([...working.nodes, father, mother], [...working.edges, ...newEdges], working),
  };
}

/**
 * Adds a child directly for a node (even when sex is `"unknown"`).
 * Reuses a single existing partner or an explicit `otherPartnerId`, otherwise creates a partner.
 */
export function addInterviewChild(
  canvas: CanvasData,
  sourceId: string,
  sex: PedigreeNode["type"] = "unknown",
  otherPartnerId?: string,
): { canvas: CanvasData; createdId: string; createdPartnerId?: string } {
  let working = promoteNodeAndPathToProband(canvas, sourceId);
  const source = working.nodes.find((n) => n.id === sourceId);
  if (!source) return { canvas, createdId: "" };

  const partners = getPartnerIds(working.edges, sourceId);
  let partnerId =
    otherPartnerId && partners.includes(otherPartnerId)
      ? otherPartnerId
      : partners.length === 1
        ? partners[0]
        : undefined;
  let createdPartnerId: string | undefined;

  if (partnerId) {
    working = promoteNodeAndPathToProband(working, partnerId);
  } else {
    const partnerRes = addInterviewPartner(working, sourceId);
    working = partnerRes.canvas;
    partnerId = partnerRes.createdId;
    createdPartnerId = partnerRes.createdId;
  }

  const pA = working.nodes.find((n) => n.id === sourceId)!;
  const pB = working.nodes.find((n) => n.id === partnerId)!;
  const childY = resolveTargetGenerationY(working.nodes, working.edges, pA, 1, GEN_GRID);
  const childX = computeNewChildX(working.nodes, working.edges, pA, pB, childY, NODE_GAP, GEN_GRID);
  const childId = nextId("fi_ch");
  const childNode = makePerson(childId, sex, childX, childY, false);
  const childEdges: PedigreeEdge[] = [
    { id: nextId("e_pc"), type: "parent-child", sourceId, targetId: childId },
    { id: nextId("e_pc"), type: "parent-child", sourceId: partnerId, targetId: childId },
  ];

  return {
    createdId: childId,
    ...(createdPartnerId ? { createdPartnerId } : {}),
    canvas: finalizeLayout([...working.nodes, childNode], [...working.edges, ...childEdges], working),
  };
}
