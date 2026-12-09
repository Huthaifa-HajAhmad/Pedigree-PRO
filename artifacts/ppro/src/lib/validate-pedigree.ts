import { multiCoupleIssues, isolatedNodeIssues, singleParentIssues } from "./validate-connections";
import { cycleIssues } from "./validate-cycles";
import { orphanedEdgeIssues, selfLoopIssues, duplicateEdgeIssues, coupleParentConflictIssues } from "./validate-edges";
import { getGenLevels } from "./validate-generations";
import { parentIdsByChild } from "./validate-helpers";
import { invalidTypeIssues, parentCountIssues } from "./validate-parent-rules";
import type { CanvasData, IssueType, ValidationResult, ValidationIssue } from "./validate-types";
import { unionIssues } from "./validate-unions";

/**
 * Checks a pedigree for structural and biological problems.
 * Issues are listed in a fixed order: edge problems first, then cycles, partner and parent
 * problems, and finally unions. Inside each group they follow the order of the edges.
 */
export function validatePedigree(canvas: CanvasData): ValidationResult {
  const { nodes, edges } = canvas;
  const nodeSet = new Set(nodes.map((n) => n.id));
  const childParentIds = parentIdsByChild(edges, nodeSet);

  const issues: ValidationIssue[] = [
    ...orphanedEdgeIssues(edges, nodeSet),
    ...selfLoopIssues(nodes, edges),
    ...duplicateEdgeIssues(nodes, edges),
    ...coupleParentConflictIssues(nodes, edges),
    ...cycleIssues(nodes, edges, nodeSet),
    ...multiCoupleIssues(nodes, edges, nodeSet),
    ...isolatedNodeIssues(nodes, edges, nodeSet),
    ...singleParentIssues(nodes, edges, childParentIds),
    ...invalidTypeIssues(nodes, edges, nodeSet),
    ...parentCountIssues(nodes, childParentIds),
    ...unionIssues(nodes, edges, nodeSet, childParentIds, getGenLevels(nodes, edges)),
  ];

  const invalidNodeIds = new Set<string>(issues.flatMap((i) => i.nodeIds));
  const invalidEdgeIds = new Set<string>(issues.flatMap((i) => i.edgeIds));
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  return { issues, errorCount, warningCount, invalidNodeIds, invalidEdgeIds };
}

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  self_loop: "Self-Loop",
  cycle: "Circular Ancestry",
  duplicate_edge: "Duplicate Edge",
  couple_parent_conflict: "Role Conflict",
  orphaned_edge: "Orphaned Edge",
  isolated_node: "Isolated Node",
  multi_couple: "Multiple Partners",
  single_parent: "Single Parent",
  invalid_parent_type: "Invalid Parent Type",
  invalid_partner_type: "Invalid Partner Type",
  too_many_parents: "Too Many Parents",
  same_sex_parents: "Same-Sex Biological Parents",
  same_sex_couple: "Same-Sex Couple",
  sibling_marriage: "Incompatible Sibling Relationship",
  incest_union: "Incompatible Familial Union",
};
