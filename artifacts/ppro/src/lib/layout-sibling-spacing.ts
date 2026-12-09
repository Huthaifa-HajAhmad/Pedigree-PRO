import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { EPSILON, buildAdjacency, buildNodeMap } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { anchoredSubtree, descendantsOf } from "./layout-subtree";
import { familiesOf } from "./layout-families";

/** Everything the sibling-spacing steps read. Built once per call. */
interface SpacingContext<T extends LayoutNode> {
  currentNodes: T[];
  nodeMap: Map<string, T>;
  excludeIds?: Set<string>;
  adj: AdjacencyMaps;
  genIndexOf?: Map<string, number>;
  genGrid: number;
  nodeGap: number;
  twinGapMono: number;
  twinGapDizygotic: number;
  descendantsMap: Map<string, Set<string>>;
}

/**
 * Spreads the inner siblings of each family (families with at least three children) evenly between the
 * outermost two, when every such move is clear of collisions. Families with twins are left alone.
 */
export function evenOutSiblingSpacing<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8,
  adjacency?: AdjacencyMaps,
): T[] {
  const currentNodes = [...nodes.map(n => ({ ...n }))];
  const adj = adjacency ?? buildAdjacency(currentNodes, edges);
  const nodeMap = buildNodeMap(currentNodes);
  const ctx: SpacingContext<T> = {
    currentNodes, nodeMap, excludeIds, adj, genIndexOf, genGrid, nodeGap, twinGapMono, twinGapDizygotic,
    descendantsMap: descendantsOf(adj),
  };

  for (const f of familiesOf(adj)) evenOutFamily(f.childIds, ctx);

  return currentNodes;
}

/** Spreads one family's siblings evenly, unless it has fewer than three children or any child has a twin. */
function evenOutFamily<T extends LayoutNode>(childIds: string[], ctx: SpacingContext<T>): void {
  const { currentNodes, nodeMap, adj } = ctx;
  const siblings = childIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  if (siblings.length < 3) return;

  const hasTwins = siblings.some(sib => {
    const twins = adj.twinsOf.get(sib.id);
    return twins && twins.length > 0;
  });
  if (hasTwins) return;

  siblings.sort((a, b) => a.x - b.x);

  const firstX = siblings[0]!.x;
  const lastX = siblings[siblings.length - 1]!.x;
  const totalSpan = lastX - firstX;
  const step = totalSpan / (siblings.length - 1);

  const siblingIdToTargetX = targetsForSiblings(siblings, firstX, step, ctx);
  if (siblingIdToTargetX && siblingIdToTargetX.size > 0) {
    applyTargets(currentNodes, siblingIdToTargetX, nodeMap);
  }
}

/**
 * The x each inner sibling's subtree should move to. Returns null when any inner sibling cannot move
 * (it is pinned or excluded, or its move would collide), so the family is left as it is.
 */
function targetsForSiblings<T extends LayoutNode>(siblings: T[], firstX: number, step: number,
  ctx: SpacingContext<T>): Map<string, number> | null {
  const siblingIdToTargetX = new Map<string, number>();

  // Temporary cloned node list for testing dry-run shifts
  const testNodes = ctx.currentNodes.map(n => ({ ...n }));
  const testNodesMap = buildNodeMap(testNodes);
  const testNodesByRow = groupByRow(testNodes, ctx);

  for (let i = 1; i < siblings.length - 1; i++) {
    const sib = siblings[i]!;
    const targetX = firstX + i * step;
    const shiftAmount = targetX - sib.x;
    if (Math.abs(shiftAmount) < 0.1) continue;

    if (ctx.excludeIds?.has(sib.id)) return null;

    // Collect the rigid subtree of this inner sibling
    const subtree = anchoredSubtree(sib.id, ctx.adj, ctx.descendantsMap);

    // If the subtree contains any pinned/excluded nodes, we cannot shift it
    const hasPinnedOrExcluded = Array.from(subtree).some(
      id => {
        const node = ctx.nodeMap.get(id);
        return node?.pinned || ctx.excludeIds?.has(id);
      }
    );
    if (hasPinnedOrExcluded) return null;

    // Test shift the subtree
    for (const id of subtree) {
      const n = testNodesMap.get(id);
      if (n) {
        n.x += shiftAmount;
      }
    }

    if (subtreeCollides(subtree, testNodesMap, testNodesByRow, ctx)) return null;

    // Record target X positions for sibling subtree nodes
    for (const id of subtree) {
      const currentVal = testNodesMap.get(id)!;
      siblingIdToTargetX.set(id, currentVal.x);
    }
  }
  return siblingIdToTargetX;
}

/** The people on each generation row (or snapped y row when there is no row index), for O(1) row lookups. */
function groupByRow<T extends LayoutNode>(nodes: T[], ctx: SpacingContext<T>): Map<number, T[]> {
  const nodesByRow = new Map<number, T[]>();
  for (const n of nodes) {
    const nGen = ctx.genIndexOf?.get(n.id) ?? (Math.round(n.y / ctx.genGrid) * ctx.genGrid);
    if (!nodesByRow.has(nGen)) {
      nodesByRow.set(nGen, []);
    }
    nodesByRow.get(nGen)!.push(n);
  }
  return nodesByRow;
}

/** True when a member of the shifted subtree is closer than its minimum gap to someone outside the subtree on its row. */
function subtreeCollides<T extends LayoutNode>(subtree: Set<string>, testNodesMap: Map<string, T>,
  testNodesByRow: Map<number, T[]>, ctx: SpacingContext<T>): boolean {
  for (const id of subtree) {
    const shiftedNode = testNodesMap.get(id)!;
    const nodeGen = ctx.genIndexOf?.get(id) ?? (Math.round(shiftedNode.y / ctx.genGrid) * ctx.genGrid);

    // Find other nodes on the same generation row (O(1) row lookup + subtree filter)
    const sameRowNodes = (testNodesByRow.get(nodeGen) ?? []).filter(
      n => !subtree.has(n.id)
    );

    for (const other of sameRowNodes) {
      const gap = Math.abs(shiftedNode.x - other.x);

      let minAllowedGap = ctx.nodeGap;
      const twins = ctx.adj.twinsOf.get(shiftedNode.id);
      if (twins && twins.includes(other.id)) {
        const twinType = ctx.adj.twinTypeOf.get(shiftedNode.id);
        minAllowedGap = twinType === "m" ? ctx.twinGapMono : ctx.twinGapDizygotic;
      }

      if (gap < minAllowedGap - EPSILON) return true;
    }
  }
  return false;
}

/** Writes the accepted x positions into the live nodes, then refreshes the id lookup. */
function applyTargets<T extends LayoutNode>(currentNodes: T[], siblingIdToTargetX: Map<string, number>,
  nodeMap: Map<string, T>): void {
  for (const n of currentNodes) {
    const targetX = siblingIdToTargetX.get(n.id);
    if (targetX !== undefined) {
      n.x = targetX;
    }
  }
  // Re-initialize nodeMap for subsequent families
  nodeMap.clear();
  for (const n of currentNodes) {
    nodeMap.set(n.id, n);
  }
}
