import { EPSILON } from "@/lib/layout-shared";

/**
 * A crossing closer than this to the end of a line is a touch at a corner or a T-junction,
 * not a crossing, so no bridge is drawn for it.
 */
const BRIDGE_CLEARANCE = 2;

/**
 * The open range of positions that count as a crossing on a line from `from` to `to`:
 * everything strictly inside the line, clear of both ends by BRIDGE_CLEARANCE.
 */
export function bridgeRange(from: number, to: number): [number, number] {
  return [Math.min(from, to) + BRIDGE_CLEARANCE, Math.max(from, to) - BRIDGE_CLEARANCE];
}

/** Tells whether a crossing at `position` is inside the bridgeable range of a line from `from` to `to`. */
export function isBridgeable(position: number, from: number, to: number): boolean {
  const [lo, hi] = bridgeRange(from, to);
  return position > lo && position < hi;
}

/** Returns a copy of `items` sorted by the number that `at` reads from each item. */
export function sortedBy<T>(items: T[], at: (item: T) => number): T[] {
  return [...items].sort((a, b) => at(a) - at(b));
}

/**
 * Returns the items of `sorted` whose `at` value lies strictly between `lo` and `hi`.
 * `sorted` must come from sortedBy with the same `at`. A binary search finds the first
 * candidate, so the cost is about log(n) plus the number of items returned.
 */
export function strictlyBetween<T>(sorted: T[], at: (item: T) => number, lo: number, hi: number): T[] {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (at(sorted[mid]!) <= lo) low = mid + 1;
    else high = mid;
  }
  const found: T[] = [];
  for (let i = low; i < sorted.length && at(sorted[i]!) < hi; i++) found.push(sorted[i]!);
  return found;
}

/** Sorts crossing positions and merges any that differ only by floating point noise. */
export function dedupeCrossings(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const merged: number[] = [];
  for (const value of sorted) {
    if (merged.length === 0 || value - merged[merged.length - 1]! > EPSILON) merged.push(value);
  }
  return merged;
}

/**
 * Each hop starts at the configured radius and is cut down to fit. It cannot pass the line's
 * ends, and each neighbouring hop gets half of the gap between the two crossings.
 * `dir` is 1 when the line runs in increasing order and -1 when it runs backwards.
 */
function hopRadii(ordered: number[], from: number, to: number, radius: number, dir: number): number[] {
  const last = ordered.length - 1;
  return ordered.map((position, i) => {
    const prev = i === 0 ? from : ordered[i - 1]!;
    const next = i === last ? to : ordered[i + 1]!;
    // Room up to the line's end is the full distance; room up to a neighbour is half the gap.
    const roomBefore = dir * (position - prev) / (i === 0 ? 1 : 2);
    const roomAfter = dir * (next - position) / (i === last ? 1 : 2);
    return Math.min(radius, roomBefore, roomAfter);
  });
}

/**
 * Draws a line from `from` to `to` that hops over each crossing. The line is at `line`:
 * a fixed y for a horizontal line (`horizontal` true), or a fixed x for a vertical one.
 * Each hop is a half circle centred on its crossing. It bulges to the left of the line's
 * direction of travel, so going right or down it bulges up or right.
 * The returned text starts with the first `L` command, so the caller must already have
 * moved to `from`. It ends at `to`.
 */
export function bridgeRun(
  line: number,
  from: number,
  to: number,
  crossings: number[],
  radius: number,
  horizontal: boolean,
): string {
  const dir = to >= from ? 1 : -1;
  const ordered = [...crossings].sort((a, b) => dir * (a - b));
  const radii = hopRadii(ordered, from, to, radius, dir);
  const point = (u: number) => (horizontal ? `${u} ${line}` : `${line} ${u}`);
  const parts: string[] = [];
  ordered.forEach((crossing, i) => {
    const r = radii[i]!;
    parts.push(`L ${point(crossing - dir * r)}`);
    parts.push(`A ${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${point(crossing + dir * r)}`);
  });
  parts.push(`L ${point(to)}`);
  return parts.join(" ");
}

/** A vertical line at x from startY to endY, with a hop over each crossing. */
export function verticalBridgePath(x: number, startY: number, endY: number, crossings: number[], radius: number): string {
  return `M ${x} ${startY} ${bridgeRun(x, startY, endY, crossings, radius, false)}`;
}

/** How far a slash mark moves each time it looks for a free spot on its line. */
const SLASH_STEP = 12;

/**
 * Finds a free spot on a line for a divorced slash mark. It tries `candidate` first, then spots
 * further out on either side, SLASH_STEP apart. A spot is free when it lies inside the line
 * (from `from` to `to`, shrunk by `reach`) and is at least `radius + reach` away from every hop.
 * Returns null when no spot is free.
 */
export function freeSlashX(
  candidate: number,
  crossings: number[],
  radius: number,
  reach: number,
  from: number,
  to: number,
): number | null {
  const lo = Math.min(from, to) + reach;
  const hi = Math.max(from, to) - reach;
  const isFree = (x: number) => x >= lo && x <= hi && crossings.every((c) => Math.abs(x - c) > radius + reach);
  for (let step = 0; step * SLASH_STEP <= hi - lo; step++) {
    const offsets = step === 0 ? [0] : [step * SLASH_STEP, -step * SLASH_STEP];
    const found = offsets.map((offset) => candidate + offset).find(isFree);
    if (found !== undefined) return found;
  }
  return null;
}
