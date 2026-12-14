/**
 * Removes unasked interview placeholder nodes and any edges attached to them so
 * clinical calculations and non-.ppro exports only reflect confirmed relatives.
 */
export function stripPlaceholders<
  N extends { id: string; isPlaceholder?: boolean },
  E extends { sourceId: string; targetId: string },
>(nodes: readonly N[], edges: readonly E[]): { nodes: N[]; edges: E[] } {
  const placeholderIds = new Set<string>();
  const keptNodes: N[] = [];
  for (const node of nodes) {
    if (node.isPlaceholder) {
      placeholderIds.add(node.id);
    } else {
      keptNodes.push(node);
    }
  }
  if (placeholderIds.size === 0) {
    return { nodes: keptNodes, edges: [...edges] };
  }
  const keptEdges = edges.filter((e) => !placeholderIds.has(e.sourceId) && !placeholderIds.has(e.targetId));
  return { nodes: keptNodes, edges: keptEdges };
}

/**
 * Counts how many nodes in the canvas are currently unasked placeholders.
 */
export function countPlaceholders(nodes: readonly { isPlaceholder?: boolean }[]): number {
  let count = 0;
  for (const node of nodes) {
    if (node.isPlaceholder) count++;
  }
  return count;
}
