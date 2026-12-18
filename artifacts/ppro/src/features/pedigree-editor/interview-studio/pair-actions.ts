import { isCoupleEdge, type CanvasData, type CoupleEdge, type PedigreeEdge, type PedigreeNode } from "../canvas/types";
import { familyRelations } from "./family-relations";
import { formatInbreedingFraction } from "./interview-batch-mutations";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { findNewValidationIssues } from "@/features/pedigree-editor/utils/consanguinity-builder";
import { finalizeInterviewLayout, nextInterviewId } from "@/features/pedigree-editor/utils/interview-mutations";
import { autoDetectConsanguinity } from "@/features/pedigree-editor/context/reducer";
import { calculateKinship } from "@/lib/inbreeding";

type Term = { en: string; ar: string };

export interface PairDescription {
  /** How B relates to A ("B is A's …"), or null when no recorded link connects them. */
  bToA: Term | null;
  /** How A relates to B ("A is B's …"). */
  aToB: Term | null;
  /** People between A and B on the describing route, A and B excluded. */
  via: PedigreeNode[];
  /** Kinship coefficient φ over confirmed people; equals the F of any child they have. */
  kinship: number;
  kinshipLabel: string | null;
  /**
   * They share a recorded ancestor (confirmed or placeholder), so a union between
   * them is consanguineous. Same rule the editor uses to type couple lines.
   */
  sharedAncestry: boolean;
  /** Non-blocking clinical advisories a new link would raise, e.g. an avuncular union. */
  advisories: string[];
  partners: boolean;
  /** The edge type joining them when they are partners. */
  unionType: PedigreeEdge["type"] | null;
  /** Both people have the same recorded parents, the rule the side panel uses for siblings. */
  fullSiblings: boolean;
  /** Twin type when they are already recorded as twins of each other. */
  twinType: "m" | "d" | null;
  /** Identical twins must share a biological sex; true when both sexes are known and differ. */
  oppositeSex: boolean;
  /** Whether a new couple link is allowed, and why not. */
  canLink: { ok: true } | { ok: false; reason: string };
}

function unionEdge(canvas: CanvasData, aId: string, bId: string): CoupleEdge | undefined {
  return canvas.edges.find(
    (e): e is CoupleEdge =>
      isCoupleEdge(e) && ((e.sourceId === aId && e.targetId === bId) || (e.sourceId === bId && e.targetId === aId)),
  );
}

function parentEdges(canvas: CanvasData, childId: string): PedigreeEdge[] {
  return canvas.edges.filter((e) => e.type === "parent-child" && e.targetId === childId);
}

function siblingFacts(canvas: CanvasData, aId: string, bId: string) {
  const pa = parentEdges(canvas, aId);
  const pb = parentEdges(canvas, bId);
  const parentsA = new Set(pa.map((e) => e.sourceId));
  const fullSiblings = parentsA.size > 0 && pb.length === parentsA.size && pb.every((e) => parentsA.has(e.sourceId));
  const groupA = pa.find((e) => e.twinGroup)?.twinGroup;
  const shared = groupA ? pb.find((e) => e.twinGroup === groupA) : undefined;
  // A twin link with no type is drawn like fraternal twins, so it is shown as that here.
  return { fullSiblings, twinType: shared ? (shared.twinType ?? "d") : null };
}

function arePartners(canvas: CanvasData, aId: string, bId: string): boolean {
  return unionEdge(canvas, aId, bId) !== undefined;
}

type CouplePlan =
  { ok: true; canvas: CanvasData; consanguineous: boolean; advisories: string[] } | { ok: false; reason: string };

function sharesAncestor(canvas: CanvasData, aId: string, bId: string): boolean {
  const probe: PedigreeEdge = { id: "__pair_probe", type: "couple", sourceId: aId, targetId: bId };
  const typed = autoDetectConsanguinity(canvas.nodes, [...canvas.edges, probe]);
  return typed.at(-1)?.type === "consanguinity";
}

/**
 * Adds the couple link without layout. Blood relatives get a consanguinity
 * (double) line; pairings the validator rejects (siblings, direct lineage) are
 * refused with its reason, and its new warnings come back as advisories.
 */
function planCouple(canvas: CanvasData, aId: string, bId: string, sharedAncestry: boolean): CouplePlan {
  if (aId === bId) return { ok: false, reason: "Choose two different people." };
  if (!canvas.nodes.some((n) => n.id === aId) || !canvas.nodes.some((n) => n.id === bId)) {
    return { ok: false, reason: "One of these people is no longer in the pedigree." };
  }
  if (arePartners(canvas, aId, bId)) return { ok: false, reason: "They are already linked as a couple." };

  let working = promoteNodeAndPathToProband(canvas, aId);
  working = promoteNodeAndPathToProband(working, bId);
  const edge: PedigreeEdge = {
    id: nextInterviewId("e_c"),
    type: sharedAncestry ? "consanguinity" : "couple",
    sourceId: aId,
    targetId: bId,
  };
  working = { ...working, edges: [...working.edges, edge] };
  const { error, warnings } = findNewValidationIssues(canvas, working);
  if (error) return { ok: false, reason: error };
  return { ok: true, canvas: working, consanguineous: sharedAncestry, advisories: warnings };
}

export function describePair(canvas: CanvasData, aId: string, bId: string): PairDescription {
  const fromA = familyRelations(canvas, aId).get(bId);
  const fromB = familyRelations(canvas, bId).get(aId);
  const kinship = calculateKinship(aId, bId, canvas.nodes, canvas.edges);
  const sharedAncestry = kinship > 0 || sharesAncestor(canvas, aId, bId);
  const plan = planCouple(canvas, aId, bId, sharedAncestry);
  const a = canvas.nodes.find((n) => n.id === aId);
  const b = canvas.nodes.find((n) => n.id === bId);
  const knownSex = (n?: PedigreeNode) => n?.type === "male" || n?.type === "female";
  return {
    bToA: fromA ? { en: fromA.en, ar: fromA.ar } : null,
    aToB: fromB ? { en: fromB.en, ar: fromB.ar } : null,
    via: fromA ? fromA.path.slice(0, -1) : [],
    kinship,
    kinshipLabel: kinship > 0 ? formatInbreedingFraction(kinship) : null,
    sharedAncestry,
    advisories: plan.ok ? plan.advisories : [],
    partners: arePartners(canvas, aId, bId),
    unionType: unionEdge(canvas, aId, bId)?.type ?? null,
    ...siblingFacts(canvas, aId, bId),
    oppositeSex: knownSex(a) && knownSex(b) && a!.type !== b!.type,
    canLink: plan.ok ? { ok: true } : { ok: false, reason: plan.reason },
  };
}

export type LinkCoupleResult =
  | { ok: true; canvas: CanvasData; consanguineous: boolean; kinshipLabel: string | null }
  | { ok: false; reason: string; canvas: CanvasData };

/** Links two existing people as a couple in one undoable step. No one is added, so only
 * the two households may move; the rest of the clinician's arrangement stays. */
export function linkPairAsCouple(canvas: CanvasData, aId: string, bId: string): LinkCoupleResult {
  const kinship = calculateKinship(aId, bId, canvas.nodes, canvas.edges);
  const plan = planCouple(canvas, aId, bId, kinship > 0 || sharesAncestor(canvas, aId, bId));
  if (!plan.ok) return { ok: false, reason: plan.reason, canvas };
  const laidOut = finalizeInterviewLayout(plan.canvas.nodes, plan.canvas.edges, plan.canvas, new Set([aId, bId]));
  return {
    ok: true,
    canvas: laidOut,
    consanguineous: plan.consanguineous,
    kinshipLabel: kinship > 0 ? formatInbreedingFraction(kinship) : null,
  };
}

export type UnionStatus = "couple" | "separated" | "divorced";

/**
 * Identity of everything `describePair` reads: people, their sex, name and
 * placeholder state, and every link. Positions are excluded, so dragging a symbol
 * while two people are selected does not re-run the relation, kinship and
 * validation passes.
 */
export function pairDescriptionKey(canvas: CanvasData): string {
  const people = canvas.nodes.map((n) => `${n.id}:${n.type}:${n.isPlaceholder ? 1 : 0}:${n.label}`).join("|");
  const links = canvas.edges
    .map((e) => `${e.type}:${e.sourceId}>${e.targetId}:${e.twinGroup ?? ""}:${e.twinType ?? ""}`)
    .join("|");
  return `${people}#${links}`;
}

/**
 * Sets an existing union to together, separated or divorced. A consanguinity
 * union keeps its double line: the edge model has one type per union, and the
 * blood relationship is the clinically load-bearing fact.
 */
export function setPairUnionStatus(canvas: CanvasData, aId: string, bId: string, status: UnionStatus): CanvasData {
  const edge = unionEdge(canvas, aId, bId);
  if (!edge || edge.type === "consanguinity" || edge.type === status) return canvas;
  return { ...canvas, edges: canvas.edges.map((e) => (e === edge ? { ...edge, type: status } : e)) };
}
