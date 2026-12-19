import { AdjacencyMaps, type EdgeSubset as LayoutEdge, type LayoutNode } from "./layout-shared";

export interface CacheEntry {
  x: number;
  y: number;
  hash: string;
}

export type LayoutCacheMap = Map<string, CacheEntry>;

/**
 * Computes a structural neighborhood hash for a single node.
 */
export function computeNodeStructuralHash(nodeId: string, adj: AdjacencyMaps): string {
  const parents = (adj.parentsOf.get(nodeId) ?? []).slice().sort().join(",");
  const children = (adj.childrenOf.get(nodeId) ?? []).slice().sort().join(",");
  const couples = (adj.couplesOf.get(nodeId) ?? []).slice().sort().join(",");
  const twinGroup = adj.twinGroupOf.get(nodeId) ?? "";
  const twinType = adj.twinTypeOf.get(nodeId) ?? "";
  return `${parents}|${children}|${couples}|${twinGroup}|${twinType}`;
}

/**
 * Computes a canonical whole-graph signature covering topology, spacing parameters,
 * pinned coordinates, and canvasWidth so repeated identical auto-layout passes can
 * short-circuit safely without leaking positions across different graphs.
 */
function lp(v: string): string {
  return `${v.length}:${v}`;
}

export function computeWholeGraphLayoutSignature(
  nodes: readonly LayoutNode[],
  edges: readonly LayoutEdge[],
  respectPinned: boolean,
  configKey: string,
): string {
  const nodeParts: string[] = new Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    const isPinned = respectPinned && Boolean(n.pinned);
    const idPart = lp(n.id);
    const typePart = lp(n.type ?? "");
    nodeParts[i] = isPinned ? `${idPart}:${typePart}:P:${n.x},${n.y}` : `${idPart}:${typePart}`;
  }
  const edgeParts: string[] = new Array(edges.length);
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]!;
    edgeParts[i] =
      `${lp(e.type)}:${lp(e.sourceId)}>${lp(e.targetId)}:${e.inverted ? "1" : "0"}:${lp(e.twinGroup ?? "")}:${lp(e.twinType ?? "")}`;
  }
  return `${lp(configKey)}#${nodeParts.length}:${nodeParts.join(";")}#${edgeParts.length}:${edgeParts.join(";")}`;
}

/**
 * Global/singleton cache container for the layout engine.
 */
export const globalLayoutCache: LayoutCacheMap = new Map();

let lastNodeGap: number | undefined;
let lastGenGrid: number | undefined;
let lastWholeGraphSignature: string | null = null;

export function getLastWholeGraphSignature(): string | null {
  return lastWholeGraphSignature;
}

export function setLastWholeGraphSignature(sig: string | null): void {
  lastWholeGraphSignature = sig;
}

/**
 * Checks if the layout spacing configuration has changed, and clears the cache if so.
 */
export function checkAndClearCache(nodeGap: number, genGrid: number): void {
  if (nodeGap !== lastNodeGap || genGrid !== lastGenGrid) {
    globalLayoutCache.clear();
    lastWholeGraphSignature = null;
    lastNodeGap = nodeGap;
    lastGenGrid = genGrid;
  }
}

/**
 * Safely clears the layout coordinates cache.
 */
export function clearLayoutCache(): void {
  globalLayoutCache.clear();
  lastWholeGraphSignature = null;
  lastNodeGap = undefined;
  lastGenGrid = undefined;
}

/**
 * Adds or updates an entry in the cache, enforcing a maximum size of 1000 to prevent memory leaks via LRU eviction.
 */
export function getCacheEntry(nodeId: string): CacheEntry | undefined {
  const entry = globalLayoutCache.get(nodeId);
  if (entry) {
    globalLayoutCache.delete(nodeId);
    globalLayoutCache.set(nodeId, entry);
  }
  return entry;
}

export function setCacheEntry(nodeId: string, entry: CacheEntry): void {
  if (globalLayoutCache.has(nodeId)) {
    globalLayoutCache.delete(nodeId);
  } else if (globalLayoutCache.size >= 1000) {
    const oldestKey = globalLayoutCache.keys().next().value;
    if (oldestKey !== undefined) {
      globalLayoutCache.delete(oldestKey);
    }
  }
  globalLayoutCache.set(nodeId, entry);
}
