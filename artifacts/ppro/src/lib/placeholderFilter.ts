function addAdjacency(map: Map<string, Set<string>>, key: string, value: string): void {
  let set = map.get(key);
  if (!set) {
    set = new Set<string>();
    map.set(key, set);
  }
  set.add(value);
}

function buildParentChildAdjacency(
  edges: readonly { type?: string; sourceId: string; targetId: string }[],
  validIds: ReadonlySet<string>,
): { parentsOf: Map<string, Set<string>>; childrenOf: Map<string, Set<string>> } {
  const parentsOf = new Map<string, Set<string>>();
  const childrenOf = new Map<string, Set<string>>();
  for (const edge of edges) {
    if (edge.type !== "parent-child" || edge.sourceId === edge.targetId) continue;
    if (!validIds.has(edge.sourceId) || !validIds.has(edge.targetId)) continue;
    addAdjacency(parentsOf, edge.targetId, edge.sourceId);
    addAdjacency(childrenOf, edge.sourceId, edge.targetId);
  }
  return { parentsOf, childrenOf };
}

/**
 * Upward BFS from confirmed nodes via parent-child edges to collect every node
 * that is confirmed or has at least one confirmed descendant (set R).
 */
function collectNodesWithConfirmedLineage(
  confirmedIds: ReadonlySet<string>,
  parentsOf: ReadonlyMap<string, ReadonlySet<string>>,
): Set<string> {
  const inR = new Set<string>(confirmedIds);
  const queue = Array.from(confirmedIds);
  for (let head = 0; head < queue.length; head++) {
    const parents = parentsOf.get(queue[head]!);
    if (!parents) continue;
    for (const parentId of parents) {
      if (inR.has(parentId)) continue;
      inR.add(parentId);
      queue.push(parentId);
    }
  }
  return inR;
}

/**
 * Finds placeholder nodes that join two or more distinct confirmed lines
 * (at least 2 distinct children in R).
 */
function findJoiningPlaceholders(
  placeholderIds: ReadonlySet<string>,
  childrenOf: ReadonlyMap<string, ReadonlySet<string>>,
  inR: ReadonlySet<string>,
): Set<string> {
  const joins = new Set<string>();
  for (const placeholderId of placeholderIds) {
    const children = childrenOf.get(placeholderId);
    if (!children) continue;
    let childrenInR = 0;
    for (const childId of children) {
      if (!inR.has(childId)) continue;
      childrenInR++;
      if (childrenInR >= 2) {
        joins.add(placeholderId);
        break;
      }
    }
  }
  return joins;
}

/**
 * Downward BFS from (confirmed nodes ∪ joins) restricted to R, removing any
 * visited placeholder from `effectivePlaceholders` so joining and bridging
 * placeholders count as real.
 */
function pruneRealPlaceholders(
  effectivePlaceholders: Set<string>,
  confirmedIds: ReadonlySet<string>,
  joins: ReadonlySet<string>,
  childrenOf: ReadonlyMap<string, ReadonlySet<string>>,
  inR: ReadonlySet<string>,
): void {
  const queue: string[] = [...confirmedIds, ...joins];
  const visited = new Set<string>(queue);
  for (const joinId of joins) {
    effectivePlaceholders.delete(joinId);
  }
  for (let head = 0; head < queue.length; head++) {
    const children = childrenOf.get(queue[head]!);
    if (!children) continue;
    for (const childId of children) {
      if (!inR.has(childId) || visited.has(childId)) continue;
      visited.add(childId);
      effectivePlaceholders.delete(childId);
      queue.push(childId);
    }
  }
}

/**
 * Computes the set of node IDs that are effective placeholders at read time.
 *
 * A node flagged `isPlaceholder: true` counts as a REAL person (and is excluded
 * from the returned set) only when:
 * 1. It is a join: at least 2 of its distinct children are confirmed or have a
 *    confirmed descendant (e.g., parents of two confirmed siblings, or a shared
 *    grandparent linking confirmed cousins), OR
 * 2. It lies on a confirmed lineage path: it has a confirmed descendant AND is
 *    a descendant of a confirmed node or of a join.
 *
 * All other placeholders (such as unasked base-family parents/grandparents
 * above a single confirmed proband, or unasked leaf nodes) remain effective
 * placeholders and are excluded from clinical math and non-.ppro exports.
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

  const { parentsOf, childrenOf } = buildParentChildAdjacency(edges, allIds);
  const inR = collectNodesWithConfirmedLineage(confirmedIds, parentsOf);
  const joins = findJoiningPlaceholders(placeholderIds, childrenOf, inR);
  pruneRealPlaceholders(placeholderIds, confirmedIds, joins, childrenOf, inR);
  return placeholderIds;
}

/**
 * Removes effective interview placeholder nodes and any edges attached to them
 * so clinical calculations and non-.ppro exports reflect all confirmed
 * relatives as well as any joining or bridging placeholders.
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
 * (when `edges` is provided, excludes joining and bridging placeholders).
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
