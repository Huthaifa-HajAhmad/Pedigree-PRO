import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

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
  /** True when the person already has >=1 sibling (for sibship) or >=1 child (for children). */
  hasExisting?: boolean;
}

export function getSiblings(
  id: string,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
): string[] {
  const out: string[] = [];
  for (const pid of parentsOf.get(id) ?? []) {
    for (const cid of childrenOf.get(pid) ?? []) {
      if (cid !== id && !out.includes(cid)) out.push(cid);
    }
  }
  return out;
}

export function isStatusAnswered(node: PedigreeNode): boolean {
  if (node.isPlaceholder) return false;
  // Seeded placeholders and auto-created founder parents default to statusUnknown: true
  // before anyone asks; require an explicit status answer or known affected/unaffected state.
  return node.affected === true || node.interview?.statusUnknown === false || node.interview?.statusAsked === true;
}

export function isAgeAnswered(node: PedigreeNode): boolean {
  if (node.isPlaceholder) return false;
  if (node.interview?.ageUnknown === true) return true;
  return /\d/.test(node.age ?? "");
}

export function isAskFieldAnswered(val?: "none" | "unknown" | "done"): boolean {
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

export function displayRole(node: PedigreeNode, fallback: string): string {
  return node.label?.trim() || fallback;
}

export function orderFemaleFirst(ids: readonly string[], byId: ReadonlyMap<string, PedigreeNode>): string[] {
  return [...ids].sort((a, b) => {
    const ta = byId.get(a)?.type;
    const tb = byId.get(b)?.type;
    if (ta === "female" && tb !== "female") return -1;
    if (tb === "female" && ta !== "female") return 1;
    return 0;
  });
}

function appendGrandparentQuestions(
  all: SweepQuestion[],
  parentIds: readonly string[],
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
) {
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
}

function appendParentalSibshipQuestions(
  all: SweepQuestion[],
  parentIds: readonly string[],
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
): Array<{ node: PedigreeNode; side: string }> {
  const auntsUncles: Array<{ node: PedigreeNode; side: string }> = [];
  for (const pid of parentIds) {
    const parent = byId.get(pid);
    if (!parent) continue;
    const parentRole = displayRole(parent, parent.type === "female" ? "Mother" : "Father");
    const side = parent.type === "female" ? "maternal" : parent.type === "male" ? "paternal" : "parental";
    const siblings = getSiblings(parent.id, parentsOf, childrenOf);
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
      hasExisting: siblings.length > 0,
    });
    for (const auId of siblings) {
      const au = byId.get(auId);
      if (au) auntsUncles.push({ node: au, side });
    }
  }
  return auntsUncles;
}

function appendNieceNephewQuestions(
  all: SweepQuestion[],
  probandId: string,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  for (const sid of getSiblings(probandId, parentsOf, childrenOf)) {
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
      hasExisting: (childrenOf.get(sib.id)?.length ?? 0) > 0,
    });
  }
}

function appendCousinQuestions(
  all: SweepQuestion[],
  auntsUncles: ReadonlyArray<{ node: PedigreeNode; side: string }>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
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
      hasExisting: (childrenOf.get(au.id)?.length ?? 0) > 0,
    });
  }
}

function appendGrandchildQuestions(
  all: SweepQuestion[],
  probandId: string,
  byId: ReadonlyMap<string, PedigreeNode>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  for (const cid of childrenOf.get(probandId) ?? []) {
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
      hasExisting: (childrenOf.get(ch.id)?.length ?? 0) > 0,
    });
  }
}

export function appendSecondAndThirdDegree(
  all: SweepQuestion[],
  proband: PedigreeNode,
  byId: ReadonlyMap<string, PedigreeNode>,
  parentsOf: ReadonlyMap<string, string[]>,
  childrenOf: ReadonlyMap<string, string[]>,
) {
  const parentIds = orderFemaleFirst(parentsOf.get(proband.id) ?? [], byId);
  appendGrandparentQuestions(all, parentIds, byId, parentsOf);
  const auntsUncles = appendParentalSibshipQuestions(all, parentIds, byId, parentsOf, childrenOf);
  appendNieceNephewQuestions(all, proband.id, byId, parentsOf, childrenOf);
  appendCousinQuestions(all, auntsUncles, childrenOf);
  appendGrandchildQuestions(all, proband.id, byId, childrenOf);
}
