import { isCoupleEdge, nodeName, pairKey } from "./validate-helpers";
import type { ValidationIssue } from "./validate-types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Links that point at a node that is no longer in the pedigree. */
export function orphanedEdgeIssues(edges: PedigreeEdge[], nodeSet: Set<string>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const edge of edges) {
    const srcMissing = !nodeSet.has(edge.sourceId);
    const tgtMissing = !nodeSet.has(edge.targetId);
    if (srcMissing || tgtMissing) {
      issues.push({
        id: `orphan-${edge.id}`,
        type: "orphaned_edge",
        severity: "error",
        message: "Edge references a missing node",
        detail: `Edge "${edge.id}" points to a node that no longer exists.`,
        nodeIds: [],
        edgeIds: [edge.id],
      });
    }
  }
  return issues;
}

/** A link from a person to themselves. */
export function selfLoopIssues(nodes: PedigreeNode[], edges: PedigreeEdge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const edge of edges) {
    if (edge.sourceId === edge.targetId) {
      issues.push({
        id: `self-${edge.id}`,
        type: "self_loop",
        severity: "error",
        message: "Individual connected to themselves",
        detail: `"${nodeName(nodes, edge.sourceId)}" has a ${edge.type} link to itself.`,
        nodeIds: [edge.sourceId],
        edgeIds: [edge.id],
      });
    }
  }
  return issues;
}

/** The same kind of link drawn twice between the same two people. The first one is the reference. */
export function duplicateEdgeIssues(nodes: PedigreeNode[], edges: PedigreeEdge[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seenEdgeKeys = new Map<string, string>(); // key → first edge id
  for (const edge of edges) {
    const key = `${edge.type}:${pairKey(edge.sourceId, edge.targetId)}`;
    if (seenEdgeKeys.has(key)) {
      issues.push({
        id: `dup-${edge.id}`,
        type: "duplicate_edge",
        severity: "warning",
        message: `Duplicate ${edge.type} connection`,
        detail: `"${nodeName(nodes, edge.sourceId)}" and "${nodeName(nodes, edge.targetId)}" are connected twice as ${edge.type}.`,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id, seenEdgeKeys.get(key)!],
      });
    } else {
      seenEdgeKeys.set(key, edge.id);
    }
  }
  return issues;
}

/** A pair of people marked both as partners and as parent and child. */
export function coupleParentConflictIssues(nodes: PedigreeNode[], edges: PedigreeEdge[]): ValidationIssue[] {
  const coupleKeys = new Set<string>();
  for (const edge of edges) {
    if (isCoupleEdge(edge)) coupleKeys.add(pairKey(edge.sourceId, edge.targetId));
  }
  const issues: ValidationIssue[] = [];
  for (const edge of edges) {
    if (edge.type === "parent-child" && coupleKeys.has(pairKey(edge.sourceId, edge.targetId))) {
      issues.push({
        id: `conflict-${edge.id}`,
        type: "couple_parent_conflict",
        severity: "error",
        message: "Individual is both partner and parent/child",
        detail: `"${nodeName(nodes, edge.sourceId)}" and "${nodeName(nodes, edge.targetId)}" are marked as both a couple and a parent-child pair.`,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id],
      });
    }
  }
  return issues;
}
