import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { ValidationIssue } from "@/lib/validate-types";

type CanvasUpdater = (prev: CanvasData) => CanvasData;
type IssueType = ValidationIssue["type"];

/** Button text for each issue type that has a one-click fix. */
export const FIX_LABELS: Partial<Record<IssueType, string>> = {
  self_loop: "Remove loops",
  orphaned_edge: "Clean edge",
  invalid_partner_type: "Remove partner link",
  sibling_marriage: "Remove couple link",
  incest_union: "Remove couple link",
  duplicate_edge: "Deduplicate",
  couple_parent_conflict: "Remove conflict",
  isolated_node: "Delete individual",
  cycle: "Break cycle",
  too_many_parents: "Reset parents",
  same_sex_parents: "Toggle parent sex",
  same_sex_couple: "Toggle partner sex",
  invalid_parent_type: "Set sex to male",
};

const removeIssueEdges = (issue: ValidationIssue): CanvasUpdater => (prev) => ({
  ...prev,
  edges: prev.edges.filter((e) => !issue.edgeIds.includes(e.id)),
});

const removeFirstDuplicateEdge = (issue: ValidationIssue): CanvasUpdater => (prev) => ({
  ...prev,
  edges: prev.edges.filter((e) => e.id !== issue.edgeIds[0]),
});

const removeIsolatedNodes = (issue: ValidationIssue): CanvasUpdater => (prev) => ({
  nodes: prev.nodes.filter((n) => !issue.nodeIds.includes(n.id)),
  edges: prev.edges.filter((e) => !issue.nodeIds.includes(e.sourceId) && !issue.nodeIds.includes(e.targetId)),
  annotations: prev.annotations.filter((a) => !issue.nodeIds.includes(a.nodeId)),
});

const removeCycleEdges = (issue: ValidationIssue): CanvasUpdater => (prev) => ({
  ...prev,
  edges: prev.edges.filter((e) => !(e.type === "parent-child" && issue.nodeIds.includes(e.sourceId) && issue.nodeIds.includes(e.targetId))),
});

const removeParentEdges = (issue: ValidationIssue): CanvasUpdater => (prev) => ({
  ...prev,
  edges: prev.edges.filter((e) => !(e.type === "parent-child" && e.targetId === issue.nodeIds[0])),
});

const flipSex = (nodeId: string | undefined): CanvasUpdater => (prev) => ({
  ...prev,
  nodes: prev.nodes.map((n) => n.id === nodeId ? { ...n, type: n.type === "male" ? "female" : "male" } : n),
});

const setMale = (nodeId: string | undefined): CanvasUpdater => (prev) => ({
  ...prev,
  nodes: prev.nodes.map((n) => n.id === nodeId ? { ...n, type: "male" } : n),
});

const FIX_UPDATERS: Partial<Record<IssueType, (issue: ValidationIssue) => CanvasUpdater>> = {
  self_loop: removeIssueEdges,
  orphaned_edge: removeIssueEdges,
  invalid_partner_type: removeIssueEdges,
  sibling_marriage: removeIssueEdges,
  incest_union: removeIssueEdges,
  couple_parent_conflict: removeIssueEdges,
  duplicate_edge: removeFirstDuplicateEdge,
  isolated_node: removeIsolatedNodes,
  cycle: removeCycleEdges,
  too_many_parents: removeParentEdges,
  same_sex_parents: (issue) => flipSex(issue.nodeIds[2]),
  same_sex_couple: (issue) => flipSex(issue.nodeIds[1]),
  invalid_parent_type: (issue) => setMale(issue.nodeIds[0]),
};

/** The canvas change that applies the fix for an issue, or null when the issue type has no fix. */
export function fixUpdaterFor(issue: ValidationIssue): CanvasUpdater | null {
  const build = FIX_UPDATERS[issue.type];
  return build ? build(issue) : null;
}
