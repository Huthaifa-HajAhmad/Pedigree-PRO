import { isCoupleEdge, nodeName, pairKey } from "./validate-helpers";
import type { ValidationIssue } from "./validate-types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

interface UnionContext {
  nodes: PedigreeNode[];
  childParentIds: Map<string, string[]>;
  genOf: Map<string, number>;
  // Pairs already reported. Each couple gets at most one issue of each kind.
  reportedSameSex: Set<string>;
  reportedSibling: Set<string>;
  reportedIncest: Set<string>;
}

interface AncestorSets {
  parents: Set<string>;
  all: Set<string>;
}

/** True when `target` can be reached by walking up from `start` through parents. */
function isAncestor(childParentIds: Map<string, string[]>, start: string, target: string): boolean {
  const queue = [...(childParentIds.get(start) ?? [])];
  const visited = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const ancestor = queue[i]!;
    if (ancestor === target) return true;
    if (visited.has(ancestor)) continue;
    visited.add(ancestor);
    queue.push(...(childParentIds.get(ancestor) ?? []));
  }
  return false;
}

/** The parents of a person, and every ancestor up to three generations back. */
function ancestorSets(parents: string[], childParentIds: Map<string, string[]>): AncestorSets {
  const d1 = new Set(parents);
  const d2 = new Set(parents.flatMap((pId) => childParentIds.get(pId) || []));
  const d3 = new Set(Array.from(d2).flatMap((pId) => childParentIds.get(pId) || []));
  return { parents: d1, all: new Set([...d1, ...d2, ...d3]) };
}

/** Uncle/aunt-niece/nephew style pairs: shared ancestry and no more than one generation apart. */
function isAvuncularPair(ctx: UnionContext, p1: PedigreeNode, p2: PedigreeNode): boolean {
  const anc1 = ancestorSets(ctx.childParentIds.get(p1.id) || [], ctx.childParentIds);
  const anc2 = ancestorSets(ctx.childParentIds.get(p2.id) || [], ctx.childParentIds);
  const sharedAncestors = Array.from(anc1.all).filter((a) => anc2.all.has(a));
  if (sharedAncestors.length === 0) return false;
  const gen1 = ctx.genOf.get(p1.id) ?? 0;
  const gen2 = ctx.genOf.get(p2.id) ?? 0;
  // Avuncular scope: limited to uncle-niece / aunt-nephew pairings where gen difference is <= 1.
  // Deeper relations like great-uncle / great-niece (gen difference = 2) are out of scope.
  if (Math.abs(gen1 - gen2) > 1) return false;
  return sharedAncestors.some((a) => anc1.parents.has(a) || anc2.parents.has(a));
}

/** The warning text for a union. Direct lineage and avuncular pairs get different wording. */
function incestDetail(p1: PedigreeNode, p2: PedigreeNode, isDirectLineage: boolean): string {
  return isDirectLineage
    ? `"${p1.label || p1.id}" and "${p2.label || p2.id}" have a direct lineage relationship (parent-child or grandparent-grandchild). Direct lineage pairings are restricted.`
    : `"${p1.label || p1.id}" and "${p2.label || p2.id}" have an avuncular relationship. Close biological family pairings are restricted in pedigrees.`;
}

function sameSexCoupleIssues(edge: PedigreeEdge, p1: PedigreeNode, p2: PedigreeNode, ctx: UnionContext): ValidationIssue[] {
  if (p1.type === "unknown" || p2.type === "unknown" || p1.type !== p2.type) return [];
  const key = pairKey(p1.id, p2.id);
  if (ctx.reportedSameSex.has(key)) return [];
  ctx.reportedSameSex.add(key);
  return [
    {
      id: `same-sex-couple-${edge.id}`,
      type: "same_sex_couple",
      severity: "warning",
      message: "Same-sex couple",
      detail: `The couple link connects two individuals of the same sex: two ${p1.type}s ("${p1.label || p1.id}" and "${p2.label || p2.id}").`,
      nodeIds: [p1.id, p2.id],
      edgeIds: [edge.id],
    },
  ];
}

/** Partners who share at least one biological parent. */
function siblingMarriageIssues(edge: PedigreeEdge, p1: PedigreeNode, p2: PedigreeNode, ctx: UnionContext): ValidationIssue[] {
  const parents1 = ctx.childParentIds.get(p1.id) || [];
  const parents2 = ctx.childParentIds.get(p2.id) || [];
  if (parents1.length === 0 || parents2.length === 0) return [];
  const sharedParents = parents1.filter((pId) => parents2.includes(pId));
  if (sharedParents.length === 0) return [];
  const key = pairKey(p1.id, p2.id);
  if (ctx.reportedSibling.has(key)) return [];
  ctx.reportedSibling.add(key);
  const sharedNames = sharedParents.map((id) => nodeName(ctx.nodes, id)).join(", ");
  return [
    {
      id: `sibling-marriage-${edge.id}`,
      type: "sibling_marriage",
      severity: "error",
      message: "Incompatible biological relationship",
      detail: `"${p1.label || p1.id}" and "${p2.label || p2.id}" share biological parent(s) (${sharedNames}). Sibling and parent-child pairings are restricted in biological pedigrees.`,
      nodeIds: [p1.id, p2.id],
      edgeIds: [edge.id],
    },
  ];
}

/** Partners who are in a direct line of descent, or who are avuncular. */
function incestIssues(edge: PedigreeEdge, p1: PedigreeNode, p2: PedigreeNode, ctx: UnionContext): ValidationIssue[] {
  const key = pairKey(p1.id, p2.id);
  if (ctx.reportedSibling.has(key) || ctx.reportedIncest.has(key)) return [];
  const isDirectLineage =
    isAncestor(ctx.childParentIds, p1.id, p2.id) || isAncestor(ctx.childParentIds, p2.id, p1.id);
  if (!isDirectLineage && !isAvuncularPair(ctx, p1, p2)) return [];
  ctx.reportedIncest.add(key);
  return [
    {
      id: `incest-union-${edge.id}`,
      type: "incest_union",
      severity: "error",
      message: "Incompatible Familial Union",
      detail: incestDetail(p1, p2, isDirectLineage),
      nodeIds: [p1.id, p2.id],
      edgeIds: [edge.id],
    },
  ];
}

/** Same-sex couples, sibling partners and close-relative partners. Each partner pair is checked in edge order. */
export function unionIssues(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  nodeSet: Set<string>,
  childParentIds: Map<string, string[]>,
  genOf: Map<string, number>,
): ValidationIssue[] {
  const ctx: UnionContext = {
    nodes,
    childParentIds,
    genOf,
    reportedSameSex: new Set(),
    reportedSibling: new Set(),
    reportedIncest: new Set(),
  };
  const issues: ValidationIssue[] = [];
  for (const edge of edges) {
    if (!isCoupleEdge(edge) || !nodeSet.has(edge.sourceId) || !nodeSet.has(edge.targetId)) continue;
    const p1 = nodes.find((n) => n.id === edge.sourceId);
    const p2 = nodes.find((n) => n.id === edge.targetId);
    if (!p1 || !p2) continue;
    // The order matters: the sibling check fills a set that the incest check reads.
    issues.push(
      ...sameSexCoupleIssues(edge, p1, p2, ctx),
      ...siblingMarriageIssues(edge, p1, p2, ctx),
      ...incestIssues(edge, p1, p2, ctx),
    );
  }
  return issues;
}
