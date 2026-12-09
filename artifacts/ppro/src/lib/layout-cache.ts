import { AdjacencyMaps } from "./layout-shared";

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
 * Global/singleton cache container for the layout engine.
 */
export const globalLayoutCache: LayoutCacheMap = new Map();

let lastLayoutInputs: string | undefined;

export function checkAndClearCache(layoutInputs: string): void {
  if (layoutInputs !== lastLayoutInputs) {
    globalLayoutCache.clear();
    lastLayoutInputs = layoutInputs;
  }
}

/**
 * Safely clears the layout coordinates cache.
 */
export function clearLayoutCache(): void {
  globalLayoutCache.clear();
  lastLayoutInputs = undefined;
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
