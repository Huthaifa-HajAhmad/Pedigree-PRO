import type { PedigreeNode } from "./types";

interface RowEntry {
  /** The person's drawn height: its y plus its family offset. */
  y: number;
  node: PedigreeNode;
}

const NO_OFFSETS = new Map<string, number>();
const rowIndexes = new WeakMap<PedigreeNode[], WeakMap<Map<string, number>, RowEntry[]>>();

// People sorted by drawn height. Built once for each nodes array and offset map. The canvas
// passes the same arrays to every lookup in a frame, so the sort runs once per frame.
function rowEntriesFor(nodes: PedigreeNode[], offsets: Map<string, number>): RowEntry[] {
  let byOffsets = rowIndexes.get(nodes);
  if (!byOffsets) {
    byOffsets = new WeakMap();
    rowIndexes.set(nodes, byOffsets);
  }
  let entries = byOffsets.get(offsets);
  if (!entries) {
    entries = nodes
      .map((node) => ({ y: node.y + (offsets.get(node.id) ?? 0), node }))
      .sort((a, b) => a.y - b.y);
    byOffsets.set(offsets, entries);
  }
  return entries;
}

/**
 * Returns the people whose drawn height is within `tolerance` of `y`. A binary search finds
 * the first candidate, so the cost is about log(n) plus the number of people returned.
 * The order of the result is by height, not by the order of `nodes`.
 */
export function nodesNearRow(
  nodes: PedigreeNode[],
  offsets: Map<string, number> | undefined,
  y: number,
  tolerance: number,
): PedigreeNode[] {
  const entries = rowEntriesFor(nodes, offsets ?? NO_OFFSETS);
  const low = firstAtOrAbove(entries, y - tolerance);
  const found: PedigreeNode[] = [];
  for (let i = low; i < entries.length && entries[i]!.y <= y + tolerance; i++) {
    found.push(entries[i]!.node);
  }
  return found;
}

/** The index of the first entry whose height is at least `height`. */
function firstAtOrAbove(entries: RowEntry[], height: number): number {
  let low = 0;
  let high = entries.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (entries[mid]!.y < height) low = mid + 1;
    else high = mid;
  }
  return low;
}
