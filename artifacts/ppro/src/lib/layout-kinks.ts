import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { EPSILON, buildAdjacency, buildNodeMap } from "./layout-shared";
import type { AdjacencyMaps, EdgeSubset, LayoutNode } from "./layout-shared";
import { getRowTolerance } from "./layout-rows";
import { familiesOf } from "./layout-families";
import type { Family } from "./layout-families";

/** Everything a family shift needs, built once per call. */
interface KinkContext<T extends LayoutNode> {
  currentNodes: T[];
  nodeMap: Map<string, T>;
  pinnedIds: Set<string>;
  genIndexOf?: Map<string, number>;
  canvasWidth?: number;
  nodeGap: number;
  genGrid: number;
  tolerance: number;
}

function collectUpstreamSubtree(
  startNodeIds: Set<string>,
  adj: AdjacencyMaps,
): Set<string> {
  const visited = new Set<string>();
  const queue = [...startNodeIds];
  for (const id of startNodeIds) {
    visited.add(id);
  }
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head]!;
    head++;

    // Parents
    const parents = adj.parentsOf.get(curr) ?? [];
    for (const pId of parents) {
      if (!visited.has(pId)) {
        visited.add(pId);
        queue.push(pId);
      }
    }

    // Couples
    const couples = adj.couplesOf.get(curr) ?? [];
    for (const cId of couples) {
      if (!visited.has(cId)) {
        visited.add(cId);
        queue.push(cId);
      }
    }
  }
  return visited;
}

export function optimizeKinks<T extends LayoutNode>(
  nodes: T[],
  edges: EdgeSubset[],
  excludeIds?: Set<string>,
  nodeGap = NODE_GAP,
  genGrid = GEN_GRID,
  genIndexOf?: Map<string, number>,
  canvasWidth?: number,
  adjacency?: AdjacencyMaps,
): T[] {
  const currentNodes = nodes.map(n => ({ ...n }));
  const adj = adjacency ?? buildAdjacency(currentNodes, edges);
  const nodeMap = buildNodeMap(currentNodes);
  const ctx: KinkContext<T> = {
    currentNodes, nodeMap, pinnedIds: new Set(excludeIds ?? []), genIndexOf, canvasWidth, nodeGap, genGrid,
    tolerance: getRowTolerance(currentNodes, genGrid),
  };

  for (const family of familiesOf(adj)) {
    straightenFamily(family, adj, ctx);
  }

  return currentNodes;
}

/** Moves a family's parents (and what is above them) so they sit over the midpoint of their children, if that is clear. */
function straightenFamily<T extends LayoutNode>(family: Family, adj: AdjacencyMaps, ctx: KinkContext<T>): void {
  const { nodeMap } = ctx;
  const parents = family.parentIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  const children = family.childIds.map(id => nodeMap.get(id)).filter((n): n is T => !!n);
  if (parents.length === 0 || children.length === 0) return;

  // Calculate current children center
  const cx = children.reduce((sum, c) => sum + c.x, 0) / children.length;
  // Calculate current parent midpoint
  const px = parents.reduce((sum, p) => sum + p.x, 0) / parents.length;

  const delta = cx - px;
  if (Math.abs(delta) < 1.0) return;

  // Build the shift set: start with the parents
  const parentsShiftSet = collectUpstreamSubtree(new Set(family.parentIds), adj);

  // If the shift set contains any children of this couple, remove them so they don't shift!
  for (const c of children) {
    parentsShiftSet.delete(c.id);
  }

  if (!isShiftAllowed(parentsShiftSet, delta, ctx)) return;

  // If all checks passed, apply the shift to the parent upstream set!
  for (const id of parentsShiftSet) {
    const n = nodeMap.get(id);
    if (n) {
      n.x += delta;
    }
  }
  // Re-initialize nodeMap coordinate values for subsequent families in the loop
  for (const n of ctx.currentNodes) {
    const mapped = nodeMap.get(n.id);
    if (mapped) {
      n.x = mapped.x;
    }
  }
}

/** A shift is allowed when nobody in it is pinned and every moved person stays inside the canvas and clear of its row. */
function isShiftAllowed<T extends LayoutNode>(parentsShiftSet: Set<string>, delta: number, ctx: KinkContext<T>): boolean {
  const { nodeMap, pinnedIds } = ctx;
  for (const id of parentsShiftSet) {
    const n = nodeMap.get(id);
    if (pinnedIds.has(id) || (n && n.pinned)) return false;
  }
  // Dry-run and check boundaries & collisions on each affected row
  for (const id of parentsShiftSet) {
    const n = nodeMap.get(id);
    if (!n) continue;
    const targetX = n.x + delta;
    if (!isInsideCanvas(targetX, ctx)) return false;
    if (collidesInRow(n, targetX, parentsShiftSet, ctx)) return false;
  }
  return true;
}

/** False when the x position would be closer to the left edge or right edge than one grid step. */
function isInsideCanvas<T extends LayoutNode>(targetX: number, ctx: KinkContext<T>): boolean {
  if (targetX < ctx.genGrid) return false;
  if (ctx.canvasWidth !== undefined && targetX > ctx.canvasWidth - ctx.genGrid) return false;
  return true;
}

/** True when a person moved to targetX would sit too close to someone on the same row who is not moving. */
function collidesInRow<T extends LayoutNode>(n: T, targetX: number, parentsShiftSet: Set<string>, ctx: KinkContext<T>): boolean {
  const { currentNodes, genIndexOf, tolerance, nodeGap } = ctx;
  const rowNodes = genIndexOf
    ? currentNodes.filter(other => genIndexOf.get(other.id) === genIndexOf.get(n.id))
    : currentNodes.filter(other => Math.abs(other.y - n.y) < tolerance);

  for (const other of rowNodes) {
    if (parentsShiftSet.has(other.id)) continue;
    if (Math.abs(targetX - other.x) < nodeGap - EPSILON) return true;
  }
  return false;
}
