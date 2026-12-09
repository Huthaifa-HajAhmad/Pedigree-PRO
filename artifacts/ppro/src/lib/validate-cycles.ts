import { nodeName } from "./validate-helpers";
import type { ValidationIssue } from "./validate-types";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Finds every person who is their own ancestor, by searching the parent-to-child links for loops. */
function findCycleNodeIds(nodes: PedigreeNode[], edges: PedigreeEdge[], nodeSet: Set<string>): Set<string> {
  const childrenOf = new Map<string, string[]>();
  for (const n of nodes) childrenOf.set(n.id, []);
  for (const edge of edges) {
    if (edge.type === "parent-child" && nodeSet.has(edge.sourceId) && nodeSet.has(edge.targetId)) {
      childrenOf.get(edge.sourceId)?.push(edge.targetId);
    }
  }

  const visited = new Set<string>();
  const inStack = new Set<string>();
  const cycleNodeIds = new Set<string>();

  function dfs(nodeId: string): boolean {
    if (inStack.has(nodeId)) {
      cycleNodeIds.add(nodeId);
      return true;
    }
    if (visited.has(nodeId)) return false;
    visited.add(nodeId);
    inStack.add(nodeId);
    for (const child of childrenOf.get(nodeId) ?? []) {
      if (dfs(child)) cycleNodeIds.add(nodeId);
    }
    inStack.delete(nodeId);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) dfs(node.id);
  }
  return cycleNodeIds;
}

/** A circular ancestry, where someone is their own ancestor. */
export function cycleIssues(nodes: PedigreeNode[], edges: PedigreeEdge[], nodeSet: Set<string>): ValidationIssue[] {
  const cycleNodeIds = findCycleNodeIds(nodes, edges, nodeSet);
  if (cycleNodeIds.size === 0) return [];
  const names = [...cycleNodeIds].map((id) => nodeName(nodes, id)).join(", ");
  return [
    {
      id: "cycle-1",
      type: "cycle",
      severity: "error",
      message: "Circular ancestry detected",
      detail: `A node is an ancestor of itself, creating an impossible family loop. Involved: ${names}.`,
      nodeIds: [...cycleNodeIds],
      edgeIds: [],
    },
  ];
}
