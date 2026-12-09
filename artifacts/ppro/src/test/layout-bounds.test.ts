import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { resolveAllCollisionsChecked, resolveAndRecenterChecked, recenterAllFamiliesChecked } from "../lib/layout-engine";
import { buildGenerations } from "../lib/layout-generations";
import type { DocumentBounds } from "../lib/layout-bounds";
import { computeAutoLayoutChecked } from "../lib/auto-layout";
import { EPSILON } from "../lib/layout-shared";
import { GEN_GRID, NODE_GAP, NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

const large = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));
const golden = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/layout-bounds-golden.json"), "utf8"));

type Input = { nodes: PedigreeNode[]; edges: PedigreeEdge[] };

// Same generators as test/performance/fixtures.mjs, so the benchmark and these tests use the same inputs.
function person(i: number, x: number, y: number): PedigreeNode {
  return { ...large.nodes[0], id: "p" + i, type: i % 2 ? "female" : "male", x, y } as PedigreeNode;
}

function edge(type: "couple" | "parent-child", a: PedigreeNode, b: PedigreeNode): PedigreeEdge {
  return { type, id: a.id + "-" + b.id, sourceId: a.id, targetId: b.id } as PedigreeEdge;
}

function makeRow(n: number, couples: boolean): Input {
  const nodes = Array.from({ length: n }, (_, i) =>
    person(i, 120 + (couples ? Math.floor(i / 2) * 150 + (i % 2) * 96.8 : i * 48), 120));
  const edges = couples ? nodes.filter((_, i) => i % 2 === 0).map((a, i) => edge("couple", a, nodes[i * 2 + 1]!)) : [];
  return { nodes, edges };
}

function makeDense(n: number): Input {
  let seed = 20261203;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const nodes: PedigreeNode[] = [];
  const edges: PedigreeEdge[] = [];
  const breadth = n / 5;
  let parents: PedigreeNode[][] = [];
  for (let g = 0; g < 5; g++) {
    const people = Array.from({ length: breadth }, (_, i) => person(nodes.length + i, 160 + i * 100, 120 + g * 120));
    nodes.push(...people);
    for (let i = 0; i < people.length && parents.length; i++) {
      for (const p of parents[Math.floor(i / 2)]!) edges.push(edge("parent-child", p, people[i]!));
    }
    const order = Array.from({ length: breadth / 2 }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    parents = order.map((family, i) => [people[2 * family]!, people[2 * order[(i + 1) % order.length]! + 1]!]);
    for (const [a, b] of parents) edges.push(edge("couple", a!, b!));
  }
  return { nodes, edges };
}

const benchmarkInputs: Record<string, Input> = {
  row100: makeRow(100, true),
  large: { nodes: large.nodes, edges: large.edges },
  dense200: makeDense(200),
  dense500: makeDense(500),
};

function positions(result: { ok: true; nodes: { id: string; x: number; y: number }[] } | { ok: false }) {
  return result.ok ? result.nodes.map(n => [n.id, n.x, n.y]) : result;
}

function width(nodes: { x: number }[]) {
  return Math.max(...nodes.map(n => n.x)) - Math.min(...nodes.map(n => n.x));
}

/** Two people in one generation row must be at least a box apart. */
function overlapCount(nodes: { id: string; x: number; y: number }[], genOf: Map<string, number>) {
  const rows = new Map<number, number[]>();
  for (const n of nodes) {
    const gen = genOf.get(n.id) ?? 0;
    rows.set(gen, [...(rows.get(gen) ?? []), n.x]);
  }
  let overlaps = 0;
  for (const xs of rows.values()) {
    xs.sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) if (xs[i]! - xs[i - 1]! < NODE_SIZE - EPSILON) overlaps++;
  }
  return overlaps;
}

function checkedWithBounds(nodes: PedigreeNode[], edges: PedigreeEdge[], bounds: DocumentBounds) {
  return resolveAllCollisionsChecked(nodes, edges, undefined, NODE_GAP, GEN_GRID, undefined, undefined,
    NODE_SIZE * 0.55, NODE_SIZE * 0.8, undefined, NODE_GAP, bounds);
}

describe("golden output without document bounds", () => {
  for (const name of ["row100", "large", "dense200"]) {
    it(`keeps the ${name} edit and arrange positions unchanged`, () => {
      const { nodes, edges } = benchmarkInputs[name]!;
      const edit = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges));
      expect(positions(edit)).toEqual(golden[name].edit);
      const arrange = computeAutoLayoutChecked(nodes, edges, false, { enableCache: false });
      expect(positions(arrange)).toEqual(golden[name].arrange);
    });
  }
});

describe("document bounds", () => {
  const bounds: DocumentBounds = { maxX: 500, maxY: 5000 };

  it("reports a pinned person outside the bounds instead of moving them", () => {
    const nodes = [
      { id: "a", x: 900, y: 120, pinned: true },
      { id: "b", x: 120, y: 120 },
    ] as PedigreeNode[];
    const result = checkedWithBounds(nodes, [], bounds);
    expect(result).toEqual({ ok: false, reason: "document_bounds_exceeded", nodeIds: ["a", "b"] });
    expect(nodes.map(n => n.x)).toEqual([900, 120]);
  });

  it("names everyone in a rigid row that is wider than the bounds", () => {
    const { nodes, edges } = makeRow(8, true);
    const result = checkedWithBounds(nodes, edges, { maxX: 420, maxY: 5000 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("document_bounds_exceeded");
    expect([...result.nodeIds].sort()).toEqual(nodes.map(n => n.id).sort());
  });

  it("returns the same positions as the unbounded run when everything fits", () => {
    const { nodes, edges } = makeRow(4, true);
    const unbounded = resolveAllCollisionsChecked(nodes, edges);
    const bounded = checkedWithBounds(nodes, edges, { maxX: 900, maxY: 5000 });
    expect(positions(bounded)).toEqual(positions(unbounded));
  });

  it("still reports a pinned conflict first when a pinned overflow also applies", () => {
    const nodes = [
      { id: "a", x: 100, y: 120, pinned: true },
      { id: "b", x: 110, y: 120, pinned: true },
      { id: "c", x: 900, y: 120, pinned: true },
    ] as PedigreeNode[];
    expect(checkedWithBounds(nodes, [], bounds)).toEqual({ ok: false, reason: "pinned_conflict", nodeIds: ["a", "b"] });
  });

  it("reports a pinned parent outside the bounds from recenterAllFamiliesChecked", () => {
    const nodes = [
      { id: "p1", x: 900, y: 120, pinned: true },
      { id: "p2", x: 1000, y: 120 },
      { id: "c", x: 950, y: 240 },
    ] as PedigreeNode[];
    const edges = [
      { id: "couple", sourceId: "p1", targetId: "p2", type: "couple" },
      { id: "pc", sourceId: "p1", targetId: "c", type: "parent-child" },
    ] as PedigreeEdge[];
    const result = recenterAllFamiliesChecked(nodes, edges, undefined, NODE_GAP, GEN_GRID, undefined, undefined,
      NODE_SIZE * 0.55, NODE_SIZE * 0.8, NODE_GAP, bounds);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("document_bounds_exceeded");
  });

  it("reports a bounds overflow from resolveAndRecenterChecked", () => {
    const { nodes, edges } = makeRow(20, true);
    const result = resolveAndRecenterChecked(nodes, edges, undefined, undefined, undefined, undefined, NODE_GAP,
      GEN_GRID, NODE_SIZE * 0.55, NODE_SIZE * 0.8, 15, NODE_GAP, { maxX: 300, maxY: 5000 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("document_bounds_exceeded");
  });

  it("reports a bounds overflow from computeAutoLayoutChecked", () => {
    const { nodes, edges } = makeRow(20, true);
    const result = computeAutoLayoutChecked(nodes, edges, false, { enableCache: false }, undefined,
      { maxX: 300, maxY: 5000 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("document_bounds_exceeded");
  });
});

describe("bounded layouts at 1.5x the arranged width", () => {
  for (const name of ["large", "dense200", "dense500"]) {
    it(`edits and arranges ${name} inside the bounds with no overlaps`, () => {
      const { nodes, edges } = benchmarkInputs[name]!;
      const genOf = buildGenerations(nodes, edges);
      const arranged = computeAutoLayoutChecked(nodes, edges, false, { enableCache: false });
      if (!arranged.ok) throw new Error("arrange failed without bounds");
      const bounds: DocumentBounds = { maxX: GEN_GRID + 1.5 * width(arranged.nodes), maxY: 1e6 };

      const arrangedBounded = computeAutoLayoutChecked(nodes, edges, false, { enableCache: false }, undefined, bounds);
      const editBounded = resolveAndRecenterChecked(nodes, edges, undefined, genOf, undefined, undefined, NODE_GAP,
        GEN_GRID, NODE_SIZE * 0.55, NODE_SIZE * 0.8, 15, NODE_GAP, bounds);

      for (const result of [arrangedBounded, editBounded]) {
        expect(result.ok).toBe(true);
        if (!result.ok) continue;
        expect(overlapCount(result.nodes, genOf)).toBe(0);
        expect(Math.max(...result.nodes.map(n => n.x))).toBeLessThanOrEqual(bounds.maxX + EPSILON);
        expect(Math.min(...result.nodes.map(n => n.x))).toBeGreaterThanOrEqual(GEN_GRID - EPSILON);
      }
    });
  }
});
