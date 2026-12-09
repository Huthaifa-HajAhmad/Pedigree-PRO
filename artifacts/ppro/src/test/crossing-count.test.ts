import { describe, it, expect } from "vitest";
import { countIncidentCrossings, segmentsCross } from "../lib/crossing-count";
import type { Segment } from "../lib/crossing-count";
import type { LayoutNode } from "../lib/layout-shared";

// The original predicate and two-list count, kept here as the reference the new code must match exactly.
function referenceLineCross(ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => {
    return (ry - py) * (qx - px) > (qy - py) * (rx - px);
  };
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
         ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

// Closed boxes: two segments whose boxes are strictly apart on either axis cannot cross.
function referenceBoxesApart(first: Segment, second: Segment): boolean {
  const { source: a, target: b } = first;
  const { source: c, target: d } = second;
  return Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.max(c.x, d.x) < Math.min(a.x, b.x)
    || Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.max(c.y, d.y) < Math.min(a.y, b.y);
}

function referenceSegmentsCross(first: Segment, second: Segment): boolean {
  const { source: a, target: b } = first;
  const { source: c, target: d } = second;
  if (a.x === c.x && a.y === c.y) return false;
  if (a.x === d.x && a.y === d.y) return false;
  if (b.x === c.x && b.y === c.y) return false;
  if (b.x === d.x && b.y === d.y) return false;
  if (referenceBoxesApart(first, second)) return false;
  return referenceLineCross(a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y);
}

function referenceCount(segments: Segment[], dynamicFlags: Uint8Array): number {
  const dynamic = segments.filter((_, i) => dynamicFlags[i]);
  const fixed = segments.filter((_, i) => !dynamicFlags[i]);
  let crossings = 0;
  for (const first of dynamic) {
    for (const second of fixed) if (referenceSegmentsCross(first, second)) crossings++;
  }
  for (let i = 0; i < dynamic.length; i++) {
    for (let j = i + 1; j < dynamic.length; j++) {
      if (referenceSegmentsCross(dynamic[i]!, dynamic[j]!)) crossings++;
    }
  }
  return crossings;
}

// Positions on the grid the layout uses, including the fractional twin and couple gaps,
// so that exact and nearly-exact collinear cases both occur.
const XS = [0, 96.8, 193.6, 290.4, 120, 216.8, 24.2, 313.6];
const YS = [120, 240, 360];

function randomSegments(seed: number, nodeCount: number, segmentCount: number) {
  let state = seed;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const nodes: LayoutNode[] = Array.from({ length: nodeCount }, (_, i) => ({
    id: "n" + i,
    x: XS[Math.floor(random() * XS.length)]!,
    y: YS[Math.floor(random() * YS.length)]!,
  }));
  const segments: Segment[] = Array.from({ length: segmentCount }, () => ({
    source: nodes[Math.floor(random() * nodeCount)]!,
    target: nodes[Math.floor(random() * nodeCount)]!,
  }));
  const dynamicFlags = new Uint8Array(segmentCount).map(() => (random() < 0.3 ? 1 : 0));
  return { segments, dynamicFlags };
}

// Offsets far below the shared tolerance, float-noise-sized nudges, and offsets a little above it.
const JITTER = [0, 0, 1e-12, -1e-12, 0.01, -0.01];

/**
 * Layouts that are hard for the predicate: four people on one fractional arithmetic progression
 * (nudged off exact collinearity), people at the same position as others, segments that share a
 * person or have zero length, and coordinates that differ by less than EPSILON.
 */
function messySegments(seed: number) {
  let state = seed;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)]!;
  const dx = pick([24.2, 96.8, 58.4, 0.05, 7.3]);
  const dy = pick([120, 240, 35.2, 24.2]);
  const nodes: LayoutNode[] = Array.from({ length: 10 }, (_, i) => {
    if (i < 4) return { id: "m" + i, x: 96.8 + i * dx + pick(JITTER), y: 120 + i * dy + pick(JITTER) };
    return { id: "m" + i, x: pick(XS) + pick(JITTER), y: pick(YS) + pick(JITTER) };
  });
  nodes[5] = { ...nodes[4]!, id: "m5" }; // a second person at exactly the same spot
  const segments: Segment[] = Array.from({ length: 24 }, () => {
    const source = pick(nodes);
    const target = random() < 0.1 ? source : pick(nodes); // zero length, or a shared person
    return { source, target };
  });
  const dynamicFlags = new Uint8Array(segments.length).map(() => (random() < 0.3 ? 1 : 0));
  return { segments, dynamicFlags };
}

describe("crossing counts", () => {
  it("matches the original two-list count on random quantised layouts", () => {
    for (let trial = 1; trial <= 300; trial++) {
      const { segments, dynamicFlags } = randomSegments(trial, 10, 24);
      expect(countIncidentCrossings(segments, dynamicFlags)).toBe(referenceCount(segments, dynamicFlags));
    }
  });

  it("gives the same answer for each pair of segments as the original test", () => {
    const { segments } = randomSegments(99, 10, 40);
    for (const first of segments) {
      for (const second of segments) {
        expect(segmentsCross(first, second)).toBe(referenceSegmentsCross(first, second));
      }
    }
  });

  it("matches the original on messy layouts: nudged collinear, touching, shared, zero-length and sub-EPSILON coordinates", () => {
    const mismatches: string[] = [];
    for (let trial = 1; trial <= 300; trial++) {
      const { segments, dynamicFlags } = messySegments(trial);
      if (countIncidentCrossings(segments, dynamicFlags) !== referenceCount(segments, dynamicFlags)) mismatches.push("count " + trial);
      for (const [i, first] of segments.entries()) {
        for (const [j, second] of segments.entries()) {
          if (segmentsCross(first, second) !== referenceSegmentsCross(first, second)) mismatches.push(`pair ${trial}:${i}:${j}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("never counts nudged collinear segments whose boxes are apart as crossing", () => {
    // Four people on one arithmetic progression, nudged by float-noise sizes. The two segments
    // end-to-start with boxes that are apart in x, so they cannot cross.
    let seed = 7;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const steps = [24.2, 96.8, 193.6, 216.8, 313.6, 120, 58.4, 0.05, 7.3];
    const rises = [120, 240, 60, 35.2, 24.2, 96.8];
    const phantoms: number[] = [];
    for (let t = 0; t < 400000; t++) {
      const dx = steps[Math.floor(random() * steps.length)]!;
      const dy = rises[Math.floor(random() * rises.length)]!;
      const x0 = Math.floor(random() * 20) * 24.2;
      const y0 = Math.floor(random() * 5) * 120;
      const people = [0, 1, 2, 3].map(k => ({
        id: "p" + k,
        x: x0 + k * dx + (random() - 0.5) * 1e-12,
        y: y0 + k * dy + (random() - 0.5) * 1e-12,
      })) as LayoutNode[];
      const first = { source: people[0]!, target: people[1]! };
      const second = { source: people[2]!, target: people[3]! };
      if (segmentsCross(first, second) || segmentsCross(second, first)) phantoms.push(t);
    }
    expect(phantoms).toEqual([]);
  });

  it("counts nothing when no segment is dynamic", () => {
    const { segments } = randomSegments(5, 10, 24);
    expect(countIncidentCrossings(segments, new Uint8Array(segments.length))).toBe(0);
  });
});
