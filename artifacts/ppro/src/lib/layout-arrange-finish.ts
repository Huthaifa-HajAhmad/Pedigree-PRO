import { computeNodeStructuralHash, getCacheEntry } from "./layout-cache";
import type { LayoutNode } from "./layout-shared";
import type { ArrangeContext } from "./layout-arrange-context";
import { DEFAULT_LEFT_MARGIN } from "./layout-arrange-context";

/**
 * Places the unpinned people that the generation pass did not place: reused cached positions
 * first, then a default position. The whole row is shifted so that nothing is left of the margin.
 */
export function placeUnpinnedNodes<T extends LayoutNode>(nodes: T[], ctx: ArrangeContext,
  genYOf: Map<number, number>, genGrid: number, respectPinned: boolean, enableCache: boolean): T[] {
  const { knownPos, nodeMap } = ctx;
  const unpinnedNodes = nodes.filter(n => !(respectPinned && n.pinned));
  seedUnpinnedPositions(unpinnedNodes, ctx, genYOf, genGrid, enableCache);

  const minX = unpinnedNodes.length > 0
    ? unpinnedNodes.reduce((min, n) => Math.min(min, knownPos.get(n.id)!.x), Infinity)
    : DEFAULT_LEFT_MARGIN;

  if (minX < DEFAULT_LEFT_MARGIN) {
    const shift = DEFAULT_LEFT_MARGIN - minX;
    for (const [id, pos] of knownPos) {
      const node = nodeMap.get(id);
      if (respectPinned && node?.pinned) continue;
      knownPos.set(id, { ...pos, x: pos.x + shift });
    }
  }

  return nodes.map((n) => {
    if (respectPinned && n.pinned) return n;
    const pos = knownPos.get(n.id);
    if (!pos) return n;
    return { ...n, x: pos.x, y: pos.y, ...(!respectPinned && n.pinned ? { pinned: false } : {}) };
  });
}

/** Sets a starting position for each unpinned person: a cached one if it still fits, else a default. */
function seedUnpinnedPositions(unpinnedNodes: LayoutNode[], ctx: ArrangeContext,
  genYOf: Map<number, number>, genGrid: number, enableCache: boolean): void {
  const { genOf, adj, knownPos } = ctx;
  // Reuse horizontal positions only when the node is still on the same generation row.
  for (const n of unpinnedNodes) {
    const gen = genOf.get(n.id) ?? 0;
    const y = genYOf.get(gen) ?? genGrid;
    const cached = enableCache ? getCacheEntry(n.id) : undefined;
    if (cached?.y === y && cached.hash === computeNodeStructuralHash(n.id, adj)) {
      knownPos.set(n.id, { x: cached.x, y });
    } else if (!knownPos.has(n.id)) {
      console.warn(`Node ${n.id} is missing from knownPos, assigning default position.`);
      knownPos.set(n.id, { x: DEFAULT_LEFT_MARGIN, y });
    }
  }
}
