import { checkAndClearCache } from "./layout-cache";
import type { DocumentBounds } from "./layout-bounds";
import type { EdgeSubset as LayoutEdge, LayoutConfig, LayoutNode } from "./layout-shared";

/** Copies the nodes, replacing any NaN or infinite coordinate with a fallback position. */
/** Clears the arrange cache when the configuration or the structure of the input has changed. */
export function checkArrangeCache<T extends LayoutNode>(cfg: LayoutConfig, canvasWidth: number | undefined,
  respectPinned: boolean, documentBounds: DocumentBounds | undefined, nodes: T[], edges: LayoutEdge[]): void {
  // The key holds configuration and structure, not unpinned positions, because arrange ignores those.
  // Pinned positions stay in the key because they anchor the layout.
  checkAndClearCache(JSON.stringify([
    cfg, canvasWidth, respectPinned, documentBounds ?? null,
    nodes.map(({ id, type, pinned, x, y }) => [id, type, pinned, pinned ? x : null, pinned ? y : null]),
    edges.map(({ sourceId, targetId, type, inverted, twinGroup, twinType }) =>
      [sourceId, targetId, type, inverted, twinGroup, twinType]),
  ]));
}

/** Centre X used to place the first generation: the pinned people's centre, else the canvas centre. */
export function effectiveCenterFor<T extends LayoutNode>(nodes: T[], respectPinned: boolean,
  canvasWidth: number | undefined, canvasCenterX: number): number {
  const pinnedNodes = respectPinned ? nodes.filter(n => n.pinned) : [];
  let effectiveCenterX = canvasCenterX;
  if (pinnedNodes.length > 0) {
    effectiveCenterX = pinnedNodes.reduce((sum, n) => sum + n.x, 0) / pinnedNodes.length;
  } else if (canvasWidth !== undefined) {
    effectiveCenterX = canvasWidth / 2;
  }
  return effectiveCenterX;
}

/** Couple edges keyed by their two ids in sorted order. */
export function coupleEdgesByKey(edges: LayoutEdge[]): Map<string, LayoutEdge> {
  const coupleEdgeMap = new Map<string, LayoutEdge>();
  for (const edge of edges) {
    if (edge.type !== "parent-child") {
      const key = edge.sourceId < edge.targetId ? `${edge.sourceId}|${edge.targetId}` : `${edge.targetId}|${edge.sourceId}`;
      coupleEdgeMap.set(key, edge);
    }
  }
  return coupleEdgeMap;
}

/** Y coordinate of each generation. Generations are spaced from the first pinned row, or from the grid. */
export function yOfGenerations(genGroups: Map<number, string[]>, sortedGens: number[], nodeMap: Map<string, LayoutNode>,
  respectPinned: boolean, genGrid: number): Map<number, number> {
  const genYOf = new Map<number, number>();
  let anchorGen: number | null = null;
  let anchorY = 0;

  if (respectPinned) {
    for (const gen of sortedGens) {
      const nodeIds = genGroups.get(gen)!;
      const pinnedYs = nodeIds
        .map((id) => nodeMap.get(id))
        .filter((n): n is LayoutNode => !!n?.pinned)
        .map((n) => n.y);
      if (pinnedYs.length > 0) {
        anchorGen = gen;
        anchorY = pinnedYs.reduce((a, b) => a + b, 0) / pinnedYs.length;
        break;
      }
    }
  }

  for (const gen of sortedGens) {
    if (anchorGen !== null) {
      genYOf.set(gen, anchorY + (gen - anchorGen) * genGrid);
    } else {
      genYOf.set(gen, genGrid + gen * genGrid);
    }
  }
  return genYOf;
}

/** Known positions before any layout: the pinned people, when pinned positions are respected. */
export function seedPinnedPositions(nodes: LayoutNode[], respectPinned: boolean): Map<string, { x: number; y: number }> {
  const knownPos = new Map<string, { x: number; y: number }>();
  // Seed with pinned positions
  for (const n of nodes) {
    if (respectPinned && n.pinned) {
      knownPos.set(n.id, { x: n.x, y: n.y });
    }
  }
  return knownPos;
}
