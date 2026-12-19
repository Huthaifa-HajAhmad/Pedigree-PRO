import type { CanvasData, PedigreeNode } from "../canvas/types";
import { splitAge } from "../utils/interview-age";
import { buildSweepQueue, type SweepQuestion } from "../utils/sweep-queue";

export type ReviewItem = {
  id: string;
  kind: "parentAge" | "onset" | "death" | "children" | "siblings" | "parent" | "detached";
  other?: string;
  detail?: string;
};

// A recorded age of two months can mean almost three months. Only compare non-overlapping ranges.
function range(raw: string) {
  const { value, unit } = splitAge(raw);
  if (!/^\d+(\.\d+)?$/.test(value)) return null;
  const amount = Number(value);
  const precision = 10 ** -(value.split(".")[1]?.length ?? 0);
  const [min, max] = { d: [1, 1], w: [7, 7], m: [28, 31], "": [365, 366] }[unit] as [number, number];
  return { unit, amount, limit: amount + precision, start: amount * min, end: (amount + precision) * max };
}

function precedes(first: NonNullable<ReturnType<typeof range>>, second: NonNullable<ReturnType<typeof range>>) {
  return first.unit === second.unit ? first.limit <= second.amount : first.end <= second.start;
}

function compareAges(parent: PedigreeNode, child: PedigreeNode) {
  if (parent.deceased || child.adopted || parent.isPlaceholder || child.isPlaceholder) return false;
  if (parent.interview?.ageUnknown || child.interview?.ageUnknown || /^\s*d\./i.test(parent.age)) return false;
  const older = range(parent.age ?? "");
  const younger = range(child.age ?? "");
  return older && younger && precedes(older, younger);
}

function checkPerson(node: PedigreeNode, issues: ReviewItem[]) {
  const { id, age, interview } = node;
  if (!node.deceased && /^\s*d\./i.test(age)) issues.push({ id, kind: "death" });
  const lifespan = !interview?.ageUnknown && range(age ?? "");
  if (!lifespan) return;
  for (const feature of node.features ?? []) {
    const onset = feature.onsetAge && range(feature.onsetAge);
    if (onset && precedes(lifespan, onset)) {
      issues.push({ id, kind: "onset", detail: feature.text + " · " + feature.onsetAge });
    }
  }
}

function detachedBranches(neighbors: Map<string, Set<string>>, source: string) {
  const visited = new Set<string>();
  const detached: ReviewItem[] = [];
  for (const id of [source, ...neighbors.keys()]) {
    if (visited.has(id)) continue;
    const stack = [id];
    visited.add(id);
    let size = 0;
    while (stack.length) {
      const current = stack.pop()!;
      size++;
      for (const next of neighbors.get(current)!) {
        if (visited.has(next)) continue;
        visited.add(next);
        stack.push(next);
      }
    }
    if (id !== source) detached.push({ id, kind: "detached", detail: String(size) });
  }
  return detached;
}

function familyIndex(canvas: CanvasData) {
  const nodes = new Map(canvas.nodes.map((n) => [n.id, n]));
  const neighbors = new Map(canvas.nodes.map((n) => [n.id, new Set<string>()]));
  const parents = new Map(canvas.nodes.map((n) => [n.id, new Set<string>()]));
  const children = new Map(canvas.nodes.map((n) => [n.id, new Set<string>()]));
  for (const { sourceId: a, targetId: b, type } of canvas.edges) {
    if (!nodes.has(a) || !nodes.has(b)) continue;
    neighbors.get(a)!.add(b);
    neighbors.get(b)!.add(a);
    if (type !== "parent-child") continue;
    parents.get(b)!.add(a);
    children.get(a)!.add(b);
  }
  return { nodes, neighbors, parents, children };
}

export const questionLabels = {
  sex: "Sex",
  age: "Age",
  status: "Clinical status",
  sibship: "Siblings",
  children: "Children",
};
export type BranchMark = { questions: SweepQuestion["kind"][]; branch: boolean };

function branchMarks(questions: SweepQuestion[], followUps: ReviewItem[]) {
  const marks = new Map<string, BranchMark>();
  for (const { id } of followUps) marks.set(id, { questions: [], branch: true });
  for (const { nodeId, kind } of questions) {
    const mark: BranchMark = marks.get(nodeId) ?? { questions: [], branch: false };
    mark.questions.push(kind);
    marks.set(nodeId, mark);
  }
  return marks;
}

export function reviewInterview(canvas: CanvasData) {
  const conflicts: ReviewItem[] = [];
  const followUps: ReviewItem[] = [];
  const { nodes, neighbors, parents, children } = familyIndex(canvas);
  const source = canvas.nodes.find((n) => n.proband) ?? canvas.nodes[0];
  for (const node of canvas.nodes) {
    const { id, interview } = node;
    const ancestors = parents.get(id)!;
    checkPerson(node, conflicts);
    for (const pid of ancestors) {
      if (compareAges(nodes.get(pid)!, node)) conflicts.push({ id: pid, kind: "parentAge", other: id });
    }
    if (interview?.childrenAsked === "none" && children.get(id)!.size) conflicts.push({ id, kind: "children" });
    if (interview?.sibsAsked === "none" && Array.from(ancestors).some((p) => children.get(p)!.size > 1)) {
      conflicts.push({ id, kind: "siblings" });
    }
    const immediate = source && (source.id === id || parents.get(source.id)!.has(id));
    if (
      !node.adopted &&
      !interview?.parentsUnknown &&
      !node.isPlaceholder &&
      (ancestors.size === 1 || (immediate && !ancestors.size))
    ) {
      followUps.push({ id, kind: "parent", detail: String(ancestors.size) });
    }
  }
  if (source) followUps.push(...detachedBranches(neighbors, source.id));
  const questions = buildSweepQueue(canvas).openQuestions;
  return { conflicts, followUps, questions, nodes, marks: branchMarks(questions, followUps) };
}
