import type { PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

/** Returns the ids of everyone above `nodeId`, found by following parent-child edges upward. */
export function getAncestors(nodeId: string, edges: PedigreeEdge[]): Set<string> {
  const ancestors = new Set<string>();
  const queue = [nodeId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    // Find parent-child edges where curr is the child
    for (const e of edges) {
      if (e.type === "parent-child" && e.targetId === curr) {
        ancestors.add(e.sourceId);
        queue.push(e.sourceId);
      }
    }
  }
  return ancestors;
}
