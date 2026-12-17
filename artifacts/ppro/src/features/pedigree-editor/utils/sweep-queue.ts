import { askAboutChildren } from "./interview-age";
import {
  appendSecondAndThirdDegree,
  displayRole,
  getSiblings,
  isAgeAnswered,
  isAskFieldAnswered,
  isStatusAnswered,
  orderFemaleFirst,
  type SweepQuestion,
} from "./sweep-queue-extended";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type { SweepQuestion };

export interface SweepQueueResult {
  totalCount: number;
  answeredCount: number;
  openQuestions: SweepQuestion[];
}

function buildAdjacency(edges: readonly PedigreeEdge[]) {
  const parentsOf = new Map<string, string[]>();
  const childrenOf = new Map<string, string[]>();
  for (const e of edges) {
    if (e.type !== "parent-child") continue;
    const p = parentsOf.get(e.targetId) ?? [];
    if (!p.includes(e.sourceId)) p.push(e.sourceId);
    parentsOf.set(e.targetId, p);
    const c = childrenOf.get(e.sourceId) ?? [];
    if (!c.includes(e.targetId)) c.push(e.targetId);
    childrenOf.set(e.sourceId, c);
  }
  return { parentsOf, childrenOf };
}

function appendPersonStatusAge(all: SweepQuestion[], node: PedigreeNode, label: string, degree: 1 | 2 | 3) {
  all.push({
    id: `status:${node.id}`,
    nodeId: node.id,
    degree,
    kind: "status",
    title: `${label} · clinical status`,
    prompt: `Is ${label} affected, unaffected, or unknown?`,
    answered: isStatusAnswered(node),
  });
  all.push({
    id: `age:${node.id}`,
    nodeId: node.id,
    degree,
    kind: "age",
    title: `${label} · age`,
    prompt: node.deceased ? `How old was ${label} when they died?` : `How old is ${label} now?`,
    answered: isAgeAnswered(node),
  });
}

function appendProbandQuestions(all: SweepQuestion[], proband: PedigreeNode) {
  const pLabel = displayRole(proband, "Proband");
  all.push({
    id: `sex:${proband.id}`,
    nodeId: proband.id,
    degree: 1,
    kind: "sex",
    title: `${pLabel} · biological sex`,
    prompt: `What is ${pLabel}'s biological sex?`,
    answered: proband.type !== "unknown" || (!proband.isPlaceholder && Boolean(proband.interview?.sexUnknown)),
  });
  appendPersonStatusAge(all, proband, pLabel, 1);
}

function appendParentStatusAgeQuestions(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
) {
  for (const pid of orderFemaleFirst(parentsOf.get(proband.id) ?? [], byId)) {
    const parent = byId.get(pid);
    if (!parent) continue;
    const fallback = parent.type === "female" ? "Mother" : parent.type === "male" ? "Father" : "Parent";
    appendPersonStatusAge(all, parent, displayRole(parent, fallback), 1);
  }
}

function appendProbandSibshipQuestions(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  const pLabel = displayRole(proband, "Proband");
  const siblings = getSiblings(proband.id, parentsOf, childrenOf);
  all.push({
    id: `sibship:${proband.id}`,
    nodeId: proband.id,
    degree: 1,
    kind: "sibship",
    title: `${pLabel}'s siblings`,
    prompt: "Any brothers or sisters?",
    femaleLabel: "+Sister",
    maleLabel: "+Brother",
    answered: isAskFieldAnswered(proband.interview?.sibsAsked),
    hasExisting: siblings.length > 0,
  });
  for (const sid of siblings) {
    const sib = byId.get(sid);
    if (sib) appendPersonStatusAge(all, sib, displayRole(sib, sib.type === "female" ? "Sister" : "Brother"), 1);
  }
}

function appendProbandChildrenQuestions(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  const pLabel = displayRole(proband, "Proband");
  const children = childrenOf.get(proband.id) ?? [];
  all.push({
    id: `children:${proband.id}`,
    nodeId: proband.id,
    degree: 1,
    kind: "children",
    title: `${pLabel}'s children`,
    prompt: "Any children?",
    femaleLabel: "+Daughter",
    maleLabel: "+Son",
    answered: isAskFieldAnswered(proband.interview?.childrenAsked),
    hasExisting: children.length > 0,
  });
  for (const cid of children) {
    const child = byId.get(cid);
    if (child) appendPersonStatusAge(all, child, displayRole(child, child.type === "female" ? "Daughter" : "Son"), 1);
  }
}

function appendFirstDegree(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  appendProbandQuestions(all, proband);
  appendParentStatusAgeQuestions(all, proband, byId, parentsOf);
  appendProbandSibshipQuestions(all, proband, byId, parentsOf, childrenOf);
  appendProbandChildrenQuestions(all, proband, byId, childrenOf);
}

function deduplicateQuestions(questions: readonly SweepQuestion[]): SweepQuestion[] {
  const seen = new Set<string>();
  const out: SweepQuestion[] = [];
  for (const q of questions) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

/**
 * Derives an ordered genetic-counseling question queue (1st -> 2nd -> 3rd degree)
 * directly from current `CanvasData`.
 */
export function buildSweepQueue(canvas: CanvasData): SweepQueueResult {
  if (canvas.nodes.length === 0) {
    return { totalCount: 0, answeredCount: 0, openQuestions: [] };
  }
  const byId = new Map(canvas.nodes.map((n) => [n.id, n]));
  const proband = canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0]!;
  const { parentsOf, childrenOf } = buildAdjacency(canvas.edges);

  const raw: SweepQuestion[] = [];
  appendFirstDegree(raw, proband, byId, parentsOf, childrenOf);
  appendSecondAndThirdDegree(raw, proband, byId, parentsOf, childrenOf);

  const all = deduplicateQuestions(raw).filter((q) => q.kind !== "children" || askAboutChildren(byId.get(q.nodeId)!));
  const openQuestions = all.filter((q) => !q.answered);
  return {
    totalCount: all.length,
    answeredCount: all.length - openQuestions.length,
    openQuestions,
  };
}
