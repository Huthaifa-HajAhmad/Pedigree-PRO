import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import type { EdgeSubset, LayoutNode } from "./layout-shared";
import { buildGenerations } from "./layout-generations";
import { getRowTolerance } from "./layout-rows";
import { resolveAllCollisions } from "./layout-collisions";
import { recenterAllFamilies } from "./layout-family-centering";

/**
 * Find the nearest free X coordinate for insertion on a specific Y row.
 * It strictly respects the requested direction to maintain topological sorting.
 * Optimized to O(N log N) via sorted-list binary search and colliders scan.
 */
export function findInsertPosition(
  nodes: LayoutNode[],
  edges: EdgeSubset[],
  targetX: number,
  targetY: number,
  excludeIds?: Set<string>,
): number {
  const tol = getRowTolerance(nodes);
  const rowNodes = nodes.filter(n => Math.abs(n.y - targetY) < tol && !excludeIds?.has(n.id));
  
  if (rowNodes.length === 0) return targetX;

  rowNodes.sort((a, b) => a.x - b.x);

  let left = rowNodes[0]!.x - NODE_GAP;
  let right = rowNodes[0]!.x + NODE_GAP;
  for (let i = 1; i <= rowNodes.length; i++) {
    const next = rowNodes[i];
    if (next && next.x - NODE_GAP <= right) {
      right = Math.max(right, next.x + NODE_GAP);
      continue;
    }
    if (targetX < left) return targetX;
    if (targetX < right) return targetX - left <= right - targetX ? left : right;
    if (next) {
      left = next.x - NODE_GAP;
      right = next.x + NODE_GAP;
    }
  }
  return targetX;
}

// ── Smart-push insertion (bidirectional) ───────────────────────────────────

/**
 * Insert a node at (targetX, targetY) and resolve collisions using the
 * unified engine. Returns the canvas with the new node placed and all
 * collisions resolved, followed by a global bottom-up parent recentering pass.
 */
export function insertNodeWithCollisionResolution(
  canvas: CanvasData,
  newNode: PedigreeNode,
  newEdges: PedigreeEdge[],
  excludeIds?: Set<string>,
  canvasWidth?: number,
): CanvasData {
  const allNodes = [...canvas.nodes, newNode];
  const allEdges = [...canvas.edges, ...newEdges];
  const exclude = new Set([...(excludeIds ?? []), newNode.id]);
  const genIndexOf = buildGenerations(allNodes, allEdges);

  let resolved = resolveAllCollisions(allNodes, allEdges, exclude, NODE_GAP, GEN_GRID, genIndexOf, canvasWidth);
  resolved = recenterAllFamilies(resolved, allEdges, exclude, NODE_GAP, GEN_GRID, genIndexOf, canvasWidth);

  return {
    ...canvas,
    nodes: resolved,
    edges: allEdges,
  };
}




// ── Surgical Space Clearing ────────────────────────────────────────────────

/**
 * Ensures there is enough empty space between `emptyStartX` and `emptyEndX`.
 * Unlike `makeSpaceAtX` which always shifts by a full NODE_GAP, this function
 * first checks whether the space is already clear. If so, it does nothing.
 * If blocked, it shifts only the exact amount needed to clear the gap.
 * This prevents unnecessary inflation of inter-family spacing.
 */
export function ensureSpaceAtX<T extends LayoutNode>(
  nodes: T[],
  emptyStartX: number,
  emptyEndX: number,
): T[] {
  // Find nodes that are inside the zone we want empty
  const blockingNodes = nodes.filter(n => n.x > emptyStartX && n.x < emptyEndX);
  if (blockingNodes.length === 0) {
    // Also check: is the first node to the right of emptyStartX already past emptyEndX?
    const rightNodes = nodes.filter(n => n.x > emptyStartX);
    if (rightNodes.length === 0) return nodes; // Nothing to the right at all
    const minRightX = rightNodes.reduce((min, n) => Math.min(min, n.x), Infinity);
    if (minRightX >= emptyEndX - 0.05) return nodes; // Already enough space
  }

  // Find the closest node to the right of emptyStartX
  const rightNodes = nodes.filter(n => n.x > emptyStartX);
  if (rightNodes.length === 0) return nodes;
  const minRightX = rightNodes.reduce((min, n) => Math.min(min, n.x), Infinity);

  const requiredShift = emptyEndX - minRightX;
  if (requiredShift <= 0) return nodes;

  // Shift everything at or right of minRightX by exactly the required amount
  return nodes.map(n => {
    if (n.x >= minRightX - 0.05) {
      return { ...n, x: n.x + requiredShift };
    }
    return n;
  });
}

// ── Topological Space Maker ────────────────────────────────────────────────

/**
 * Creates topological space at a specific X coordinate by shifting all nodes
 * to the right of this coordinate by the requested amount. This guarantees
 * the insertion point is completely empty across the entire canvas, preserving
 * the global topological order without relying on physics-based collision pushing.
 */
export function makeSpaceAtX<T extends LayoutNode>(
  nodes: T[],
  xThreshold: number,
  space: number = NODE_GAP,
): T[] {
  return nodes.map(n => {
    if (n.x >= xThreshold - 0.05) { // allow small float tolerance
      return { ...n, x: n.x + space };
    }
    return n;
  });
}
