import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { buildDescendantsMap } from "./layout-shared";
import type { AdjacencyMaps, LayoutNode } from "./layout-shared";

/** Axis-aligned bounding box */
export interface BBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// ── Bounding box computation ───────────────────────────────────────────────

/** Compute the bounding box of a single node */
function nodeBBox(node: LayoutNode): BBox {
  const halfS = NODE_SIZE / 2;
  return {
    left: node.x - halfS,
    right: node.x + halfS,
    top: node.y - halfS,
    bottom: node.y + halfS,
  };
}

/** Merge multiple bounding boxes into one enclosing bbox */
function mergeBBoxes(boxes: BBox[]): BBox {
  if (boxes.length === 0) {
    return { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  }
  return {
    left: boxes.reduce((min, b) => Math.min(min, b.left), Infinity),
    right: boxes.reduce((max, b) => Math.max(max, b.right), -Infinity),
    top: boxes.reduce((min, b) => Math.min(min, b.top), Infinity),
    bottom: boxes.reduce((max, b) => Math.max(max, b.bottom), -Infinity),
  };
}

/**
 * Recursively compute the bounding box of a node and all its descendants.
 * Includes the node itself, its couple partners, and all children (recursive).
 */
export function computeSubtreeBBox(
  nodeId: string,
  nodeMap: Map<string, LayoutNode>,
  adj: AdjacencyMaps,
  visited?: Set<string>,
): BBox {
  const v = visited ?? new Set<string>();
  const subtreeIds = collectSubtree(nodeId, adj, v, { anchorMarriedIn: true });
  const boxes: BBox[] = [];
  for (const id of subtreeIds) {
    const node = nodeMap.get(id);
    if (node) {
      boxes.push(nodeBBox(node));
    }
  }
  return mergeBBoxes(boxes);
}

// ── Subtree collection ─────────────────────────────────────────────────────

/**
 * Collect all descendant node IDs of a given node (children, grandchildren, etc.)
 * AND their couple partners. This is the full "subtree" that must move together.
 */
export function collectDescendants(
  startNodeId: string,
  adj: AdjacencyMaps,
  visited = new Set<string>()
): Set<string> {
  const stack = [startNodeId];
  while (stack.length > 0) {
    const nodeId = stack.pop()!;
    if (visited.has(nodeId)) continue;
    visited.add(nodeId);

    const children = adj.childrenOf.get(nodeId) ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      const childId = children[i]!;
      if (!visited.has(childId)) {
        stack.push(childId);
      }
    }
  }
  return visited;
}

export function collectSubtree(
  nodeId: string,
  adj: AdjacencyMaps,
  visited?: Set<string>,
  options?: { anchorMarriedIn?: boolean; ignoreAnchorForIds?: Set<string> },
  descendantsMap?: Map<string, Set<string>>,
): Set<string> {
  const descendants = descendantsMap?.get(nodeId) ?? collectDescendants(nodeId, adj);
  const v = visited ?? new Set<string>();

  const stack = [nodeId];
  while (stack.length > 0) {
    const curr = stack.pop()!;
    if (v.has(curr)) continue;
    v.add(curr);

    pushAllowedPartners(curr, adj, v, stack, descendants, options);
    // Children, then twins
    pushUnvisitedReversed(adj.childrenOf.get(curr) ?? [], v, stack);
    pushUnvisitedReversed(adj.twinsOf.get(curr) ?? [], v, stack);
  }
  return v;
}

/** Pushes the couple partners of a person. A married-in partner is skipped when the walk is anchored and the partner is blocked. */
function pushAllowedPartners(curr: string, adj: AdjacencyMaps, visited: Set<string>, stack: string[],
  descendants: Set<string>, options?: { anchorMarriedIn?: boolean; ignoreAnchorForIds?: Set<string> }): void {
  for (const partnerId of adj.couplesOf.get(curr) ?? []) {
    if (visited.has(partnerId)) continue;
    if (options?.anchorMarriedIn && isMarriedInBlocked(partnerId, adj, descendants, options)) continue;
    stack.push(partnerId);
  }
}

/**
 * True when a married-in partner must be left out of an anchored walk: one of the partner's parents is
 * outside the anchor's descendants, and the partner is not on the ignore list.
 */
function isMarriedInBlocked(partnerId: string, adj: AdjacencyMaps, descendants: Set<string>,
  options: { ignoreAnchorForIds?: Set<string> }): boolean {
  const partnerParents = adj.parentsOf.get(partnerId) ?? [];
  const hasExternalParents = partnerParents.some(pId => !descendants.has(pId));
  const shouldIgnore = options.ignoreAnchorForIds?.has(partnerId);
  return hasExternalParents && !shouldIgnore;
}

/** Pushes the ids not yet visited, last one first, so the stack pops them in list order. */
function pushUnvisitedReversed(ids: string[], visited: Set<string>, stack: string[]): void {
  for (let i = ids.length - 1; i >= 0; i--) {
    const id = ids[i]!;
    if (!visited.has(id)) {
      stack.push(id);
    }
  }
}

// Subtree membership depends on the relationship graph, not on positions. Each
// descendants map is built once per relationship map (see descendantsOf), so this
// memo lives as long as that relationship map does.
const anchoredSubtreeMemos = new WeakMap<Map<string, Set<string>>, Map<string, Set<string>>>();

// Descendant sets depend only on the relationship maps. Building them once per map
// lets every collision and centering pass in one layout call share them.
const descendantsMemo = new WeakMap<AdjacencyMaps, Map<string, Set<string>>>();

export function descendantsOf(adj: AdjacencyMaps): Map<string, Set<string>> {
  let descendants = descendantsMemo.get(adj);
  if (!descendants) {
    descendants = buildDescendantsMap(adj);
    descendantsMemo.set(adj, descendants);
  }
  return descendants;
}

/** Anchored subtree of a root, reused for every call in the same pass. */
export function anchoredSubtree(
  rootId: string,
  adj: AdjacencyMaps,
  descendantsMap?: Map<string, Set<string>>,
): Set<string> {
  if (!descendantsMap) return collectSubtree(rootId, adj, undefined, { anchorMarriedIn: true });
  let memo = anchoredSubtreeMemos.get(descendantsMap);
  if (!memo) {
    memo = new Map();
    anchoredSubtreeMemos.set(descendantsMap, memo);
  }
  let subtree = memo.get(rootId);
  if (!subtree) {
    subtree = collectSubtree(rootId, adj, undefined, { anchorMarriedIn: true }, descendantsMap);
    memo.set(rootId, subtree);
  }
  return subtree;
}
