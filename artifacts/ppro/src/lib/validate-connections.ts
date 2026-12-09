import { isCoupleEdge, nodeName } from "./validate-helpers";
import type { ValidationIssue } from "./validate-types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** A person with more than two partners. This is a warning, since it may be intentional. */
export function multiCoupleIssues(nodes: PedigreeNode[], edges: PedigreeEdge[], nodeSet: Set<string>): ValidationIssue[] {
  const partnerCount = new Map<string, Set<string>>();
  for (const n of nodes) partnerCount.set(n.id, new Set());
  for (const edge of edges) {
    if (isCoupleEdge(edge) && nodeSet.has(edge.sourceId) && nodeSet.has(edge.targetId)) {
      partnerCount.get(edge.sourceId)?.add(edge.targetId);
      partnerCount.get(edge.targetId)?.add(edge.sourceId);
    }
  }
  const issues: ValidationIssue[] = [];
  for (const [nodeId, partners] of partnerCount) {
    if (partners.size > 2) {
      issues.push({
        id: `multi-couple-${nodeId}`,
        type: "multi_couple",
        severity: "warning",
        message: "Individual has more than 2 partner connections",
        detail: `"${nodeName(nodes, nodeId)}" is connected as a couple to ${partners.size} individuals. Please verify this is intentional.`,
        nodeIds: [nodeId, ...partners],
        edgeIds: [],
      });
    }
  }
  return issues;
}

/** A person with no links at all. Only reported when the pedigree has more than one person. */
export function isolatedNodeIssues(nodes: PedigreeNode[], edges: PedigreeEdge[], nodeSet: Set<string>): ValidationIssue[] {
  const connectedNodeIds = new Set<string>();
  for (const edge of edges) {
    if (nodeSet.has(edge.sourceId)) connectedNodeIds.add(edge.sourceId);
    if (nodeSet.has(edge.targetId)) connectedNodeIds.add(edge.targetId);
  }
  const issues: ValidationIssue[] = [];
  for (const node of nodes) {
    if (!connectedNodeIds.has(node.id) && nodes.length > 1) {
      issues.push({
        id: `isolated-${node.id}`,
        type: "isolated_node",
        severity: "warning",
        message: "Individual has no connections",
        detail: `"${node.label || node.id}" is not connected to any other individual in the pedigree.`,
        nodeIds: [node.id],
        edgeIds: [],
      });
    }
  }
  return issues;
}

/** A child with only one recorded parent. The message differs when that parent has a partner. */
export function singleParentIssues(
  nodes: PedigreeNode[],
  edges: PedigreeEdge[],
  childParentIds: Map<string, string[]>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [childId, parentIds] of childParentIds) {
    if (parentIds.length !== 1) continue;
    const singleParentId = parentIds[0]!;
    const hasPartner = edges.some(
      (e) => isCoupleEdge(e) && (e.sourceId === singleParentId || e.targetId === singleParentId),
    );
    const childName = nodeName(nodes, childId);
    const parentName = nodeName(nodes, singleParentId);
    issues.push({
      id: `single-parent-${childId}`,
      type: "single_parent",
      severity: "warning",
      message: hasPartner ? "Child connected to only one parent in a couple" : "Child has only one parent",
      detail: hasPartner
        ? `${childName} has a parent-child link from only one parent (${parentName}) even though that parent has a partner. Add a second parent-child edge to complete the family.`
        : `${childName} is connected to only one parent (${parentName}). Consider adding the other parent for a complete pedigree.`,
      nodeIds: [childId, singleParentId],
      edgeIds: [],
    });
  }
  return issues;
}
