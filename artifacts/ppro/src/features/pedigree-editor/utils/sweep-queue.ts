import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface SweepQuestion {
  id: string;
  nodeId: string;
  degree: 1 | 2 | 3;
  kind: "sex" | "status" | "age" | "sibship" | "children";
  title: string;
  prompt: string;
  femaleLabel?: string;
  maleLabel?: string;
  answered: boolean;
}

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

function getSiblings(id: string, parentsOf: ReadonlyMap<string, string[]>, childrenOf: ReadonlyMap<string, string[]>) {
  const out: string[] = [];
  for (const pid of parentsOf.get(id) ?? []) {
    for (const cid of childrenOf.get(pid) ?? []) {
      if (cid !== id && !out.includes(cid)) out.push(cid);
    }
  }
  return out;
}

function isStatusAnswered(node: PedigreeNode): boolean {
  if (node.isPlaceholder) return false;
  return Boolean(node.affected) || node.interview?.statusUnknown !== undefined;
}

function isAgeAnswered(node: PedigreeNode): boolean {
  if (node.isPlaceholder) return false;
  if (node.interview?.ageUnknown === true) return true;
  return /\d/.test(node.age ?? "");
}

function isAskFieldAnswered(val?: "none" | "unknown" | "done"): boolean {
  return val === "none" || val === "unknown" || val === "done";
}

function isAdultEligible(node: PedigreeNode): boolean {
  const raw = node.age?.trim() ?? "";
  if (!raw) return true;
  if (raw.endsWith("m")) return false;
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return true;
  return Number(match[1]) >= 18;
}

function displayRole(node: PedigreeNode, fallback: string): string {
  return node.label?.trim() || fallback;
}

function orderFemaleFirst(ids: readonly string[], byId: ReadonlyMap<string, PedigreeNode>): string[] {
  return [...ids].sort((a, b) => {
    const ta = byId.get(a)?.type;
    const tb = byId.get(b)?.type;
    if (ta === "female" && tb !== "female") return -1;
    if (tb === "female" && ta !== "female") return 1;
    return 0;
  });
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
    prompt: `What is ${label}'s age (or age at death)?`,
    answered: isAgeAnswered(node),
  });
}

function appendFirstDegree(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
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

  for (const pid of orderFemaleFirst(parentsOf.get(proband.id) ?? [], byId)) {
    const parent = byId.get(pid);
    if (!parent) continue;
    const role = displayRole(
      parent,
      parent.type === "female" ? "Mother" : parent.type === "male" ? "Father" : "Parent",
    );
    appendPersonStatusAge(all, parent, role, 1);
  }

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
  });
  for (const sid of getSiblings(proband.id, parentsOf, childrenOf)) {
    const sib = byId.get(sid);
    if (!sib) continue;
    appendPersonStatusAge(all, sib, displayRole(sib, sib.type === "female" ? "Sister" : "Brother"), 1);
  }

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
  });
  for (const cid of childrenOf.get(proband.id) ?? []) {
    const child = byId.get(cid);
    if (!child) continue;
    appendPersonStatusAge(all, child, displayRole(child, child.type === "female" ? "Daughter" : "Son"), 1);
  }
}

function appendSecondAndThirdDegree(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  const parentIds = orderFemaleFirst(parentsOf.get(proband.id) ?? [], byId);
  for (const pid of parentIds) {
    const parent = byId.get(pid);
    const side = parent?.type === "female" ? "Maternal" : parent?.type === "male" ? "Paternal" : "Parental";
    for (const gpId of orderFemaleFirst(parentsOf.get(pid) ?? [], byId)) {
      const gp = byId.get(gpId);
      if (!gp) continue;
      const gpLabel = displayRole(gp, `${side} ${gp.type === "female" ? "GM" : "GF"}`);
      all.push({
        id: `status:${gp.id}`,
        nodeId: gp.id,
        degree: 2,
        kind: "status",
        title: gpLabel,
        prompt: `Ask about ${gpLabel} (living, affected, or unknown)?`,
        answered: isStatusAnswered(gp),
      });
    }
  }

  const auntsUncles: Array<{ node: PedigreeNode; side: string }> = [];
  for (const pid of parentIds) {
    const parent = byId.get(pid);
    if (!parent) continue;
    const parentRole = displayRole(parent, parent.type === "female" ? "Mother" : "Father");
    const side = parent.type === "female" ? "maternal" : parent.type === "male" ? "paternal" : "parental";
    all.push({
      id: `sibship:${parent.id}`,
      nodeId: parent.id,
      degree: 2,
      kind: "sibship",
      title: `${parentRole}'s siblings`,
      prompt: `${parentRole}'s brothers or sisters?`,
      femaleLabel: "+Aunt",
      maleLabel: "+Uncle",
      answered: isAskFieldAnswered(parent.interview?.sibsAsked),
    });
    for (const auId of getSiblings(parent.id, parentsOf, childrenOf)) {
      const au = byId.get(auId);
      if (au) auntsUncles.push({ node: au, side });
    }
  }

  for (const sid of getSiblings(proband.id, parentsOf, childrenOf)) {
    const sib = byId.get(sid);
    if (!sib || !isAdultEligible(sib)) continue;
    const sibLabel = displayRole(sib, sib.type === "female" ? "Sister" : "Brother");
    all.push({
      id: `children:${sib.id}`,
      nodeId: sib.id,
      degree: 2,
      kind: "children",
      title: `${sibLabel}'s children`,
      prompt: `Any nieces or nephews (${sibLabel}'s children)?`,
      femaleLabel: "+Niece",
      maleLabel: "+Nephew",
      answered: isAskFieldAnswered(sib.interview?.childrenAsked),
    });
  }

  for (const { node: au, side } of auntsUncles) {
    const auLabel = displayRole(au, au.type === "female" ? "Aunt" : "Uncle");
    all.push({
      id: `children:${au.id}`,
      nodeId: au.id,
      degree: 3,
      kind: "children",
      title: `${auLabel}'s children`,
      prompt: `Any cousins on ${side} side (${auLabel}'s children)?`,
      femaleLabel: "+Cousin (F)",
      maleLabel: "+Cousin (M)",
      answered: isAskFieldAnswered(au.interview?.childrenAsked),
    });
  }

  for (const cid of childrenOf.get(proband.id) ?? []) {
    const ch = byId.get(cid);
    if (!ch || !isAdultEligible(ch)) continue;
    const chLabel = displayRole(ch, ch.type === "female" ? "Daughter" : "Son");
    all.push({
      id: `children:${ch.id}`,
      nodeId: ch.id,
      degree: 3,
      kind: "children",
      title: `${chLabel}'s children`,
      prompt: `Any grandchildren (children of ${chLabel})?`,
      femaleLabel: "+Granddaughter",
      maleLabel: "+Grandson",
      answered: isAskFieldAnswered(ch.interview?.childrenAsked),
    });
  }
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

  const all = deduplicateQuestions(raw);
  const openQuestions = all.filter((q) => !q.answered);
  return {
    totalCount: all.length,
    answeredCount: all.length - openQuestions.length,
    openQuestions,
  };
}
