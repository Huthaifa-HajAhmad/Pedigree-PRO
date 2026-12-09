import type { LayoutNode } from "./layout-shared";

/** One edge, drawn as a straight line between the centres of its two people. */
export interface Segment {
  source: LayoutNode;
  target: LayoutNode;
}

/** True when the point r is on the left of the line from p to q. */
function ccw(px: number, py: number, qx: number, qy: number, rx: number, ry: number): boolean {
  return (ry - py) * (qx - px) > (qy - py) * (rx - px);
}

/** True when the straight line a-b crosses the straight line c-d. */
function lineSegmentsCross(ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number): boolean {
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
         ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

/**
 * True when the closed boxes of two edges are strictly apart on either axis. Such edges cannot touch.
 * The line test below can still report a crossing for nearly collinear edges that are far apart
 * (float rounding flips a sign), so this check must run first.
 */
function boxesApart(first: Segment, second: Segment): boolean {
  const { source: a, target: b } = first;
  const { source: c, target: d } = second;
  return Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x)
    || Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y);
}

/** True when two edges cross on the page. Edges that share a person never count as crossing. */
export function segmentsCross(first: Segment, second: Segment): boolean {
  const { source: a, target: b } = first;
  const { source: c, target: d } = second;
  if (a.x === c.x && a.y === c.y) return false;
  if (a.x === d.x && a.y === d.y) return false;
  if (b.x === c.x && b.y === c.y) return false;
  if (b.x === d.x && b.y === d.y) return false;
  if (boxesApart(first, second)) return false;
  return lineSegmentsCross(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
}

/**
 * Counts the crossings that involve a dynamic edge (one whose flag is 1): each dynamic edge
 * against every other edge, and each pair of dynamic edges once. The dynamic edge goes first in
 * each pair, as the float test is not symmetric under swapping its arguments.
 */
export function countIncidentCrossings(segments: Segment[], isDynamic: Uint8Array): number {
  let crossings = 0;
  for (let i = 0; i < segments.length; i++) {
    if (!isDynamic[i]) continue;
    for (let j = 0; j < segments.length; j++) {
      if (j === i || (isDynamic[j] && j < i)) continue;
      if (segmentsCross(segments[i]!, segments[j]!)) crossings++;
    }
  }
  return crossings;
}
