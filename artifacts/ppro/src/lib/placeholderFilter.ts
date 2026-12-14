function buildParentLookup(
  edges: readonly { type?: string; sourceId: string; targetId: string }[],
  validIds: ReadonlySet<string>,
): Map<string, string[]> {
  const parentsOf = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.type !== "parent-child" || edge.sourceId === edge.targetId) continue;
    if (!validIds.has(edge.sourceId) || !validIds.has(edge.targetId)) continue;
    let parents = parentsOf.get(edge.targetId);
    if (!parents) {
      parents = [];
      parentsOf.set(edge.targetId, parents);
    }
    parents.push(edge.sourceId);
  }
  return parentsOf;
}

/**
 * Computes the set of node IDs that are effective placeholders: nodes flagged
 * `isPlaceholder: true` that have NO confirmed (non-placeholder) descendant via
 * `parent-child` edges. A placeholder with any confirmed descendant counts as
 * a real person at read time so consanguinity loops and lineages stay intact.
 */
export function getEffectivePlaceholderIds(
  nodes: readonly { id: string; isPlaceholder?: boolean }[],
  edges: readonly { type?: string; sourceId: string; targetId: string }[],
): Set<string> {
  const placeholderIds = new Set<string>();
  const confirmedIds = new Set<string>();
  const allIds = new Set<string>();
  for (const node of nodes) {
    allIds.add(node.id);
    if (node.isPlaceholder) placeholderIds.add(node.id);
    else confirmedIds.add(node.id);
  }
  if (placeholderIds.size === 0 || confirmedIds.size === 0) {
    return placeholderIds;
  }

  const parentsOf = buildParentLookup(edges, allIds);
  // Walk upward from confirmed nodes so any ancestor placeholder is treated as real.
  const queue = Array.from(confirmedIds);
  const visited = new Set<string>(confirmedIds);
  for (let head = 0; head < queue.length; head++) {
    const parents = parentsOf.get(queue[head]!);
    if (!parents) continue;
    for (const parentId of parents) {
      if (visited.has(parentId)) continue;
      visited.add(parentId);
      placeholderIds.delete(parentId);
      queue.push(parentId);
    }
  }
  return placeholderIds;
}

/**
 * Removes effective interview placeholder nodes (those with no confirmed
 * descendants) and any edges attached to them so clinical calculations and
 * non-.ppro exports reflect all confirmed relatives and their ancestors.
 */
export function stripPlaceholders<
  N extends { id: string; isPlaceholder?: boolean },
  E extends { sourceId: string; targetId: string; type?: string },
>(nodes: readonly N[], edges: readonly E[]): { nodes: N[]; edges: E[] } {
  const effectivePlaceholderIds = getEffectivePlaceholderIds(nodes, edges);
  if (effectivePlaceholderIds.size === 0) {
    return { nodes: [...nodes], edges: [...edges] };
  }
  const keptNodes = nodes.filter((node) => !effectivePlaceholderIds.has(node.id));
  const keptEdges = edges.filter(
    (edge) => !effectivePlaceholderIds.has(edge.sourceId) && !effectivePlaceholderIds.has(edge.targetId),
  );
  return { nodes: keptNodes, edges: keptEdges };
}

/**
 * Counts how many nodes in the canvas are currently effective placeholders
 * (when `edges` is provided, excludes placeholders with confirmed descendants).
 */
export function countPlaceholders(
  nodes: readonly { id: string; isPlaceholder?: boolean }[],
  edges?: readonly { type?: string; sourceId: string; targetId: string }[],
): number {
  if (edges) {
    return getEffectivePlaceholderIds(nodes, edges).size;
  }
  let count = 0;
  for (const node of nodes) {
    if (node.isPlaceholder) count++;
  }
  return count;
}
