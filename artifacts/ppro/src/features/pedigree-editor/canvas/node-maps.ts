import type { PedigreeNode } from "./types";

// Person id to person, built once per nodes array. Drag frames pass a new array, so each frame builds
// its map once instead of once per loop.
const nodeMaps = new WeakMap<PedigreeNode[], Map<string, PedigreeNode>>();
export function nodeMapOf(nodes: PedigreeNode[]): Map<string, PedigreeNode> {
  let map = nodeMaps.get(nodes);
  if (!map) {
    map = new Map(nodes.map((n) => [n.id, n]));
    nodeMaps.set(nodes, map);
  }
  return map;
}
