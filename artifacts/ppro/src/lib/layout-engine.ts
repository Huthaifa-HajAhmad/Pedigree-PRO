// ─── Layout engine: per-edit entry points ──────────────────────────────────
//
// Collision detection and resolution for the pedigree canvas. The functions here run on every
// add, move or sibling action. Each stage lives in its own module; this file re-exports the
// per-edit entry points. The import and arrange path (computeAutoLayout) is in auto-layout.ts.
//
// Design principles:
//   1. Family-aware: shifts move entire nuclear families, not individual nodes.
//   2. Bounding-box collisions: a family's footprint includes all members.
//   3. Bidirectional cost optimisation: for every collision, both shift
//      directions are evaluated and the cheaper one is chosen.
//   4. Recursive subtree awareness: shifting a node shifts its entire
//      descendant tree.
//   5. Single-pass resolution: one call to resolveAllCollisions() handles
//      all rows.
// ──────────────────────────────────────────────────────────────────────────

import { NODE_GAP, NODE_SIZE, GEN_GRID } from "@/features/pedigree-editor/canvas/types";
import type { EdgeSubset, LayoutNode, AdjacencyMaps } from "./layout-shared";
import { buildAdjacency, isFixedNode, sanitizeNodes } from "./layout-shared";
import { minimizeCrossings } from "./crossing-minimization";
import { swapCouplePartners } from "./layout-partner-order";
import { liftMovableToTop } from "./layout-top-edge";
import type { DocumentBounds, LayoutConflict } from "./layout-bounds";
import { LayoutConflictError, PinnedBlockConflictError } from "./layout-bounds";
import { resolveAllCollisions, resolveAllCollisionsChecked } from "./layout-collisions";
import { recenterAllFamilies, recenterAllFamiliesChecked } from "./layout-family-centering";
import { recenterParents } from "./layout-recenter-parents";
import { recenterAllChildren } from "./layout-recenter-children";
import { evenOutSiblingSpacing } from "./layout-sibling-spacing";
import { insertNodeWithCollisionResolution } from "./layout-insert";
export { resolveAllCollisions, resolveAllCollisionsChecked, recenterParents, recenterAllChildren, evenOutSiblingSpacing,
  recenterAllFamilies, recenterAllFamiliesChecked, swapCouplePartners, insertNodeWithCollisionResolution };

// ── Convenience: resolve and recenter in one call ──────────────────────────

function getIncrementalExcludeIds(
  nodes: LayoutNode[],
  adj: AdjacencyMaps,
  affectedNodeIds: Set<string>
): Set<string> {
  const affected = new Set<string>(affectedNodeIds);
  let queue = Array.from(affectedNodeIds);

  for (let step = 0; step < 2; step++) {
    const nextQueue: string[] = [];
    for (const id of queue) {
      const parents = adj.parentsOf.get(id) ?? [];
      const children = adj.childrenOf.get(id) ?? [];
      const spouses = adj.couplesOf.get(id) ?? [];

      const neighbors = [...parents, ...children, ...spouses];
      for (const n of neighbors) {
        if (!affected.has(n)) {
          affected.add(n);
          nextQueue.push(n);
        }
      }
    }
    queue = nextQueue;
  }

  const exclude = new Set<string>();
  for (const n of nodes) {
    if (!affected.has(n.id)) {
      exclude.add(n.id);
    }
  }
  return exclude;
}

/** The people this pass must not move: the caller's exclusions, plus everyone outside the edited area when one is given. */
function passExcludeIds(nodes: LayoutNode[], adj: AdjacencyMaps, excludeIds: Set<string> | undefined,
  affectedNodeIds: Set<string> | undefined): Set<string> | undefined {
  if (!affectedNodeIds || affectedNodeIds.size === 0) return excludeIds;
  const incrementalExclude = getIncrementalExcludeIds(nodes, adj, affectedNodeIds);
  return new Set([...(excludeIds ?? []), ...incrementalExclude]);
}

/**
 * Full pipeline: resolve all collisions, then globally recenter parents.
 * This is the main entry point for the layout engine.
 */
export function resolveAndRecenter<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  affectedNodeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  twinGapMono = NODE_SIZE * 0.55,
  twinGapDizygotic = NODE_SIZE * 0.8,
  crossingMinimizationSweeps = 15,
  onConflict?: (conflict: LayoutConflict) => void,
  coupleSpacing = nodeGap,
  documentBounds?: DocumentBounds,
): T[] {
  // Sanitize any NaN/Infinite coordinates that may have been persisted to IndexedDB
  // from previous layout bugs.  Replace bad values with rough fallbacks so the layout
  // engine can recenter them — the subsequent passes will find their correct positions.
  nodes = sanitizeNodes(nodes, nodeGap, genGrid);

  // One relationship map serves every pass below, since no pass adds or removes people or relationships.
  const adj = buildAdjacency(nodes, edges);
  const finalExcludeIds = passExcludeIds(nodes, adj, excludeIds, affectedNodeIds);
  // With a document size, unpinned people above the top grid line move down onto it before the passes run.
  if (documentBounds) {
    const fixedIds = finalExcludeIds ?? new Set<string>();
    nodes = liftMovableToTop(nodes, node => isFixedNode(node, fixedIds), genGrid);
  }
  const resolved = resolveAllCollisions(nodes, edges, finalExcludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, twinGapMono, twinGapDizygotic, undefined, onConflict, coupleSpacing, adj);
  // The edit path starts the crossing minimiser from parent order, so it can remove more crossings.
  const minimized = minimizeCrossings(resolved, edges, genIndexOf, finalExcludeIds, crossingMinimizationSweeps, adj, { orderByParents: true });
  const resolved2 = resolveAllCollisions(minimized, edges, finalExcludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, twinGapMono, twinGapDizygotic, undefined, onConflict, coupleSpacing, adj);
  const swapped = swapCouplePartners(resolved2, edges, nodeGap, finalExcludeIds, adj);
  return recenterAllFamilies(swapped, edges, finalExcludeIds, nodeGap, genGrid, genIndexOf, canvasWidth, twinGapMono, twinGapDizygotic, onConflict, coupleSpacing, documentBounds, adj);
}

export function resolveAndRecenterChecked<T extends LayoutNode>(
  nodes: T[], edges: EdgeSubset[], excludeIds?: Set<string>, genIndexOf?: Map<string, number>,
  canvasWidth?: number, affectedNodeIds?: Set<string>, nodeGap = NODE_GAP, genGrid = GEN_GRID,
  twinGapMono = NODE_SIZE * 0.55, twinGapDizygotic = NODE_SIZE * 0.8, crossingMinimizationSweeps = 15,
  coupleSpacing = nodeGap, documentBounds?: DocumentBounds,
): { ok: true; nodes: T[] } | LayoutConflict {
  try {
    const result = resolveAndRecenter(nodes, edges, excludeIds, genIndexOf, canvasWidth, affectedNodeIds,
      nodeGap, genGrid, twinGapMono, twinGapDizygotic, crossingMinimizationSweeps,
      conflict => { throw new LayoutConflictError(conflict); }, coupleSpacing, documentBounds);
    return { ok: true, nodes: result };
  } catch (error) {
    if (error instanceof LayoutConflictError) return error.conflict;
    if (error instanceof PinnedBlockConflictError) return { ok: false, reason: "pinned_conflict", nodeIds: error.nodeIds };
    throw error;
  }
}
