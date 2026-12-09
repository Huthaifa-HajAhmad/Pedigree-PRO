// ─── Auto-layout algorithm for pedigree canvases ──────────────────────────
//
// Strategy:
//  1. Build parent-child and couple adjacency from edges.
//  2. BFS from roots to assign each node a generation number.
//     - Couple partners are forced into the same generation.
//  3. Determine the Y coordinate of each generation:
//     - If `respectPinned` and the generation contains pinned nodes, anchor Y
//       to the average Y of those pinned nodes.
//     - Otherwise use the default grid (GEN_Y_START + gen * GEN_SPACING).
//  4. For each generation, lay out unpinned nodes:
//     - Group couple pairs together.
//     - Sort groups left-to-right by average parent X position.
//     - Children are centered under BOTH parents in a couple (not just the one
//       with the parent-child edge) by expanding the effective parent set to
//       include couple partners.
//     - Spread nodes evenly, centering the row under the average parent X.
//  5. Pinned nodes are never moved (their positions act as anchors for
//     adjacent generations and for centering their children).
// ──────────────────────────────────────────────────────────────────────────

import type { LayoutNode, EdgeSubset as LayoutEdge } from "./layout-shared";

import type { AdjacencyMaps, LayoutConfig } from "./layout-shared";
import { DEFAULT_LAYOUT_CONFIG, buildAdjacency, isFixedNode, sanitizeNodes } from "./layout-shared";
import type { DocumentBounds, LayoutConflict } from "./layout-bounds";
import { liftMovableToTop } from "./layout-top-edge";
import { buildGenerationsWith } from "./layout-generations";
import { minimizeCrossings } from "./crossing-minimization";
import { resolveAllCollisionsChecked } from "./layout-collisions";
import { recenterAllFamiliesChecked } from "./layout-family-centering";
import { swapCouplePartners } from "./layout-partner-order";
import { computeNodeStructuralHash, setCacheEntry } from "./layout-cache";
import type { ArrangeContext } from "./layout-arrange-context";
import { checkArrangeCache, coupleEdgesByKey, effectiveCenterFor, seedPinnedPositions, yOfGenerations } from "./layout-arrange-setup";
import { placeUnpinnedNodes } from "./layout-arrange-finish";
import { groupUnpinnedByParentage, mergeMarriageLinkedGroups } from "./layout-arrange-groups";
import { componentOrder, connectFounderGroups, groupRemainingFounders, placeFounderGroups } from "./layout-arrange-founders";
import { buildSiblingGroups, placeGroupsInGeneration } from "./layout-arrange-place";
import { applyBarycenterHeuristic } from "./layout-barycenter";

export function computeAutoLayout<T extends LayoutNode>(
  nodes: T[], edges: LayoutEdge[], respectPinned: boolean, config?: Partial<LayoutConfig>, canvasWidth?: number,
): T[] {
  const result = computeAutoLayoutChecked(nodes, edges, respectPinned, config, canvasWidth);
  return result.ok ? result.nodes : nodes;
}

export function computeAutoLayoutChecked<T extends LayoutNode>(
  nodes: T[], edges: LayoutEdge[], respectPinned: boolean, config?: Partial<LayoutConfig>, canvasWidth?: number,
  documentBounds?: DocumentBounds,
): { ok: true; nodes: T[] } | LayoutConflict {
  const cfg = { ...DEFAULT_LAYOUT_CONFIG, ...config };
  const { nodeGap, genGrid, hSpacing, coupleSpacing, groupGap, twinGapMono, twinGapDizygotic } = cfg;
  if (nodes.length === 0) return { ok: true, nodes };
  const sanitized = sanitizeNodes(nodes, nodeGap, genGrid);
  if (cfg.enableCache !== false) checkArrangeCache(cfg, canvasWidth, respectPinned, documentBounds, sanitized, edges);
  const nodeMap = new Map(sanitized.map((n) => [n.id, n]));
  const adj = buildAdjacency(sanitized, edges);
  const genOf = buildGenerationsWith(sanitized, edges, adj);
  const genGroups = new Map<number, string[]>();
  for (const [id, gen] of genOf) {
    if (!genGroups.has(gen)) genGroups.set(gen, []);
    genGroups.get(gen)!.push(id);
  }
  const sortedGens = [...genGroups.keys()].sort((a, b) => a - b);
  const genYOf = yOfGenerations(genGroups, sortedGens, nodeMap, respectPinned, genGrid);
  const ctx: ArrangeContext = {
    nodeGap, hSpacing, coupleSpacing, groupGap, twinGapMono, twinGapDizygotic,
    effectiveCenterX: effectiveCenterFor(sanitized, respectPinned, canvasWidth, cfg.canvasCenterX),
    nodeMap, knownPos: seedPinnedPositions(sanitized, respectPinned),
    coupleEdgeMap: coupleEdgesByKey(edges), genOf, adj,
  };
  for (const gen of sortedGens) layoutGeneration(ctx, genGroups.get(gen)!, genYOf.get(gen)!, gen);
  const placed = placeUnpinnedNodes(sanitized, ctx, genYOf, genGrid, respectPinned, cfg.enableCache !== false);
  const pinnedIds = new Set(sanitized.filter((n) => respectPinned && n.pinned).map((n) => n.id));
  const barycentered = applyBarycenterHeuristic(placed, edges, genOf, adj, coupleSpacing, hSpacing, twinGapMono, twinGapDizygotic);
  const minimized = minimizeCrossings(barycentered, edges, genOf, pinnedIds, cfg.crossingMinimizationSweeps, adj);
  const settled = settleArrangedNodes(minimized, edges, pinnedIds, cfg, canvasWidth, documentBounds, genOf, adj);
  if (!settled.ok) return settled;
  const result = settled.nodes.map((node) => !respectPinned && nodeMap.get(node.id)?.pinned ? { ...node, pinned: true } : node) as T[];
  if (cfg.enableCache !== false) storeArrangeCache(result, adj);
  return { ok: true, nodes: result };
}

/** Lays out the unpinned people of one generation around their parents, left to right. */
function layoutGeneration(ctx: ArrangeContext, nodeIds: string[], y: number, gen: number): void {
  const unpinnedIds = nodeIds.filter((id) => !ctx.knownPos.has(id));
  if (unpinnedIds.length === 0) return;
  const { parentsOf, couplesOf, childrenOf } = ctx.adj;
  const { remainingFounders, groupsMap, groupCenterX, nodeToGroupKey } = groupUnpinnedByParentage(
    unpinnedIds, parentsOf, couplesOf, ctx.knownPos, ctx.nodeMap, ctx.effectiveCenterX);
  mergeMarriageLinkedGroups(unpinnedIds, groupsMap, groupCenterX, nodeToGroupKey, couplesOf, ctx.effectiveCenterX);
  const founderGroups = groupRemainingFounders(remainingFounders, couplesOf, nodeToGroupKey);
  const orderedFgKeys = componentOrder(founderGroups, connectFounderGroups(founderGroups, childrenOf, couplesOf));
  const groupWidths = placeFounderGroups(ctx, founderGroups, orderedFgKeys, groupsMap, groupCenterX);
  const sibGroups = buildSiblingGroups(groupsMap, groupCenterX, groupWidths, ctx.effectiveCenterX);
  placeGroupsInGeneration(ctx, sibGroups, gen, y);
}

/** Removes overlaps, swaps couple partners where that helps, and recentres each family. */
function settleArrangedNodes<T extends LayoutNode>(nodes: T[], edges: LayoutEdge[], pinnedIds: Set<string>,
  cfg: LayoutConfig, canvasWidth: number | undefined, documentBounds: DocumentBounds | undefined,
  genOf: Map<string, number>, adj: AdjacencyMaps): { ok: true; nodes: T[] } | LayoutConflict {
  const { nodeGap, genGrid, coupleSpacing, twinGapMono, twinGapDizygotic } = cfg;
  // With a document size, unpinned people above the top grid line move down onto it first, so the bounds check below sees them there.
  const lifted = documentBounds ? liftMovableToTop(nodes, node => isFixedNode(node, pinnedIds), genGrid) : nodes;
  const resolved = resolveAllCollisionsChecked(lifted, edges, pinnedIds, nodeGap, genGrid, genOf, canvasWidth,
    twinGapMono, twinGapDizygotic, undefined, coupleSpacing, undefined, adj);
  if (!resolved.ok) return resolved;
  const swappedNodes = swapCouplePartners(resolved.nodes, edges, coupleSpacing, pinnedIds, adj);
  return recenterAllFamiliesChecked(swappedNodes, edges, pinnedIds, nodeGap, genGrid, genOf, canvasWidth,
    twinGapMono, twinGapDizygotic, coupleSpacing, documentBounds, adj);
}

/** Stores each person's finished position and structure, so the next arrange can reuse them. */
function storeArrangeCache<T extends LayoutNode>(nodes: T[], adj: AdjacencyMaps): void {
  for (const resNode of nodes) {
    const currentHash = computeNodeStructuralHash(resNode.id, adj);
    setCacheEntry(resNode.id, { x: resNode.x, y: resNode.y, hash: currentHash });
  }
}
