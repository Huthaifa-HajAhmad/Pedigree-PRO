import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import { buildAdjacency } from "../lib/layout-shared";
import { buildGenerations } from "../lib/layout-generations";
import { recenterAllFamilies, resolveAllCollisions, resolveAllCollisionsChecked, resolveAndRecenterChecked } from "../lib/layout-engine";
import { rowsWithinBudget } from "../lib/layout-rows";
import { computeAutoLayout } from "../lib/auto-layout";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";

// Same generators as test/performance/fixtures.mjs. That file cannot be imported
// here because its import.meta.url is not a file URL under vitest.
const large: { nodes: LayoutNode[]; edges: EdgeSubset[] } = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));
function dense(n: number): { nodes: LayoutNode[]; edges: EdgeSubset[] } {
  let seed = 20261203;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const nodes: LayoutNode[] = [], edges: EdgeSubset[] = [];
  const breadth = n / 5;
  let parents: LayoutNode[][] = [];
  for (let g = 0; g < 5; g++) {
    const people = Array.from({ length: breadth }, (_, i) => ({ id: "p" + (nodes.length + i), type: (nodes.length + i) % 2 ? "female" as const : "male" as const, x: 160 + i * 100, y: 120 + g * 120 }));
    nodes.push(...people);
    for (let i = 0; i < people.length && parents.length; i++) {
      for (const p of parents[Math.floor(i / 2)]!) edges.push(child(p.id, people[i]!.id));
    }
    const order = Array.from({ length: breadth / 2 }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    parents = order.map((family, i) => [people[2 * family]!, people[2 * order[(i + 1) % order.length]! + 1]!]);
    for (const [a, b] of parents) edges.push(couple(a!.id, b!.id));
  }
  return { nodes, edges };
}

const GEN_Y = [120, 240, 360, 480, 600];
const person = (id: string, type: "male" | "female", x: number, gen: number, pinned = false): LayoutNode =>
  ({ id, type, x, y: GEN_Y[gen]!, pinned });
const couple = (a: string, b: string): EdgeSubset => ({ id: `${a}-${b}`, sourceId: a, targetId: b, type: "couple" });
const child = (parent: string, id: string): EdgeSubset => ({ id: `${parent}>${id}`, sourceId: parent, targetId: id, type: "parent-child" });

function width(nodes: LayoutNode[]): number {
  const xs = nodes.map(n => n.x);
  return Math.max(...xs) - Math.min(...xs);
}

/** Counts adjacent same-row pairs that are closer than their required gap. */
function countOverlaps(nodes: LayoutNode[], edges: EdgeSubset[]): number {
  const genOf = buildGenerations(nodes, edges);
  const adj = buildAdjacency(nodes, edges);
  const rows = Map.groupBy(nodes, n => genOf.get(n.id));
  let overlaps = 0;
  for (const row of rows.values()) {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      const left = sorted[i - 1]!;
      const right = sorted[i]!;
      const twin = adj.twinsOf.get(left.id)?.includes(right.id);
      const required = twin ? (adj.twinTypeOf.get(left.id) === "m" ? 24.2 : 35.2) : NODE_GAP;
      if (right.x - left.x < required - 0.05) overlaps++;
    }
  }
  return overlaps;
}

const densePedigrees = [200, 500] as const;

describe("per-edit compaction on dense pedigrees", () => {
  it.each(densePedigrees)("keeps a per-edit layout of %i people within 1.5x of its arrange width", (count) => {
    const { nodes, edges } = dense(count);
    const arranged = computeAutoLayout(nodes, edges, false, { enableCache: false });
    const edited = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges));
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(width(edited.nodes)).toBeLessThanOrEqual(1.5 * width(arranged));
  });

  it.each([["dense200", dense(200)], ["dense500", dense(500)], ["large", large]] as const)(
    "leaves no overlaps after a per-edit layout of %s", (_name, { nodes, edges }) => {
      const edited = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges));
      expect(edited.ok).toBe(true);
      if (!edited.ok) return;
      expect(countOverlaps(edited.nodes, edges)).toBe(0);
    });

  it("does not grow the width when the same edit is repeated", () => {
    const { nodes, edges } = dense(200);
    const first = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const firstWidth = width(first.nodes);
    let current = first.nodes;
    for (let i = 0; i < 3; i++) {
      const next = resolveAndRecenterChecked(current, edges, undefined, buildGenerations(current, edges));
      expect(next.ok).toBe(true);
      if (!next.ok) return;
      current = next.nodes;
      expect(width(current)).toBeLessThanOrEqual(firstWidth + 0.1);
    }
  });
});

describe("couple spacing", () => {
  it("snaps a married-in spouse next to the partner, even when she was placed far away", () => {
    const nodes = [person("g1", "male", 120, 0), person("g2", "female", 216.8, 0),
      person("f", "male", 168.4, 1), person("m", "female", 900, 1), person("c", "male", 534, 2)];
    const edges = [couple("g1", "g2"), child("g1", "f"), child("g2", "f"), couple("f", "m"),
      child("f", "c"), child("m", "c")];
    const result = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byId = new Map(result.nodes.map(n => [n.id, n]));
    expect(Math.abs(byId.get("m")!.x - byId.get("f")!.x)).toBeCloseTo(NODE_GAP, 1);
  });

  it("uses the given couple spacing for a married-in spouse", () => {
    const nodes = [person("f", "male", 120, 0), person("m", "female", 700, 0)];
    const edges = [couple("f", "m")];
    const result = resolveAllCollisions(nodes, edges, undefined, NODE_GAP, undefined,
      buildGenerations(nodes, edges), undefined, undefined, undefined, undefined, undefined, 180);
    expect(Math.abs(result[1]!.x - result[0]!.x)).toBeCloseTo(180, 1);
  });

  it("keeps the current spread of an in-family couple", () => {
    const nodes = [person("g1", "male", 120, 0), person("g2", "female", 216.8, 0),
      person("h1", "male", 700, 0), person("h2", "female", 796.8, 0),
      person("f", "male", 168.4, 1), person("m", "female", 732.4, 1)];
    const edges = [couple("g1", "g2"), couple("h1", "h2"), child("g1", "f"), child("g2", "f"),
      child("h1", "m"), child("h2", "m"), couple("f", "m")];
    const result = resolveAllCollisions(nodes, edges, undefined, NODE_GAP, undefined, buildGenerations(nodes, edges));
    const byId = new Map(result.map(n => [n.id, n]));
    expect(Math.abs(byId.get("m")!.x - byId.get("f")!.x)).toBeCloseTo(564, 1);
  });

  it("does not fold an in-family couple into a rigid block around a person who sits between them", () => {
    const nodes = [person("g1", "male", 120, 0), person("g2", "female", 216.8, 0),
      person("h1", "male", 700, 0), person("h2", "female", 796.8, 0),
      person("f", "male", 168.4, 1), person("m", "female", 732.4, 1), person("x", "male", 450, 1)];
    const edges = [couple("g1", "g2"), couple("h1", "h2"), child("g1", "f"), child("g2", "f"),
      child("h1", "m"), child("h2", "m"), couple("f", "m")];
    const result = resolveAllCollisions(nodes, edges, undefined, NODE_GAP, undefined, buildGenerations(nodes, edges));
    const byId = new Map(result.map(n => [n.id, n]));
    expect(byId.get("x")!.x).toBeCloseTo(450, 1);
    expect(Math.abs(byId.get("m")!.x - byId.get("f")!.x)).toBeCloseTo(564, 1);
  });

  it("keeps the spread of a pinned couple even when another person sits between the partners", () => {
    const nodes = [person("a", "male", 120, 0, true), person("b", "female", 370, 0, true),
      person("x", "male", 250, 0)];
    const result = resolveAllCollisions(nodes, [couple("a", "b")], undefined, NODE_GAP, undefined,
      buildGenerations(nodes, [couple("a", "b")]));
    const byId = new Map(result.map(n => [n.id, n]));
    expect(byId.get("b")!.x - byId.get("a")!.x).toBeCloseTo(250, 1);
  });

  it("keeps the spread of a couple whose partners are both pinned", () => {
    const nodes = [person("a", "male", 120, 0, true), person("b", "female", 370, 0, true)];
    const result = resolveAllCollisions(nodes, [couple("a", "b")], undefined, NODE_GAP, undefined,
      buildGenerations(nodes, [couple("a", "b")]));
    expect(result[1]!.x - result[0]!.x).toBeCloseTo(250, 1);
  });
});

describe("row shift propagation", () => {
  it("does not move a child whose other parent stays in place", () => {
    // a and x overlap, so the solver moves a left by 43.4 and x right by 43.4.
    const nodes = [person("a", "male", 500, 0), person("x", "female", 510, 0),
      person("q", "male", 1000, 0), person("c", "female", 300, 1)];
    const edges = [child("a", "c"), child("q", "c")];
    const result = resolveAllCollisions(nodes, edges, undefined, NODE_GAP, undefined, buildGenerations(nodes, edges));
    const byId = new Map(result.map(n => [n.id, n]));
    expect(byId.get("a")!.x).toBeCloseTo(456.6, 1);
    expect(byId.get("c")!.x).toBeCloseTo(300, 1);
  });

  it("moves a couple's child together with both parents", () => {
    // The couple a-b is pushed right by the unrelated founder q, so both parents move by the same amount.
    const nodes = [person("a", "male", 400, 0), person("b", "female", 496.8, 0),
      person("q", "male", 470, 0), person("c", "male", 700, 1)];
    const edges = [couple("a", "b"), child("a", "c"), child("b", "c")];
    const result = resolveAllCollisions(nodes, edges, undefined, NODE_GAP, undefined, buildGenerations(nodes, edges));
    const byId = new Map(result.map(n => [n.id, n]));
    const parentShift = byId.get("a")!.x - 400;
    expect(Math.abs(parentShift)).toBeGreaterThan(1);
    expect(byId.get("b")!.x - 496.8).toBeCloseTo(parentShift, 1);
    expect(byId.get("c")!.x - 700).toBeCloseTo(parentShift, 1);
  });
});

describe("family recentering", () => {
  it("does not move parents outward when that would widen their row", () => {
    const nodes = [person("x", "male", 120, 0), person("p1", "male", 1000, 0), person("p2", "female", 1096.8, 0),
      person("c", "male", 1600, 1)];
    const edges = [couple("p1", "p2"), child("p1", "c"), child("p2", "c")];
    const result = recenterAllFamilies(nodes, edges, undefined, NODE_GAP, undefined, buildGenerations(nodes, edges));
    const byId = new Map(result.map(n => [n.id, n]));
    expect(byId.get("p1")!.x).toBeCloseTo(1000, 1);
    expect(byId.get("c")!.x).toBeCloseTo(1048.4, 1);
  });
});

describe("rollback width budget", () => {
  const rowKey = (n: LayoutNode) => Math.round(n.y / 120);
  const row = (span: number): LayoutNode[] => [0, 1, 2, 3, 4].map(i => ({ id: `r${i}`, type: "male", x: 120 + (span / 4) * i, y: 120 }));

  it("accepts a row that widens by about one gap during centering", () => {
    const before = row(387.2);
    expect(rowsWithinBudget(before, row(450), rowKey, NODE_GAP)).toBe(true);
  });

  it("rejects a row that blows up past its budget", () => {
    const before = row(387.2);
    expect(rowsWithinBudget(before, row(5000), rowKey, NODE_GAP)).toBe(false);
  });
});

describe("pinned neighbours and the left edge", () => {
  it("reports a pinned conflict when a pin in the same row makes the left-edge floor impossible", () => {
    const nodes = [person("p", "male", 110, 0, true), person("u", "female", 13.2, 0)];
    const result = resolveAllCollisionsChecked(nodes, [], undefined, NODE_GAP, undefined, buildGenerations(nodes, []));
    expect(result).toMatchObject({ ok: false, reason: "pinned_conflict" });
  });

  it("moves an unpinned person to the grid floor when the pinned person is in another row", () => {
    const nodes = [person("p", "male", 110, 0, true), person("u", "female", 13.2, 1)];
    const generations = new Map([["p", 0], ["u", 1]]);
    const result = resolveAllCollisionsChecked(nodes, [], undefined, NODE_GAP, undefined, generations);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byId = new Map(result.nodes.map(n => [n.id, n]));
    expect(byId.get("p")!.x).toBe(110);
    expect(byId.get("u")!.x).toBeGreaterThanOrEqual(120);
  });
});

describe("recentering children of excluded parents", () => {
  it("keeps tightly spaced pinned twins when centering a child in another family", () => {
    const nodes = [person("a", "male", 200, 0, true), person("b", "female", 600, 0, true),
      person("t1", "male", 190, 1, true), person("t2", "male", 210, 1, true),
      person("child", "female", 800, 1)];
    const edges = [
      { ...child("a", "t1"), twinGroup: "twins", twinType: "m" as const },
      { ...child("a", "t2"), twinGroup: "twins", twinType: "m" as const },
      child("b", "child"),
    ];

    const result = resolveAndRecenterChecked(nodes, edges, undefined, buildGenerations(nodes, edges),
      undefined, undefined, NODE_GAP, 120, 20);

    expect(result).toMatchObject({ ok: true, nodes: [
      { x: 200 }, { x: 600 }, { x: 190 }, { x: 210 }, { x: 600 },
    ] });
  });

  it("re-centres a new child under pinned parents when no sibling is fixed", () => {
    const nodes = [person("a", "male", 120, 0, true), person("b", "female", 216.8, 0, true),
      person("n", "female", 800, 1)];
    const edges = [couple("a", "b"), child("a", "n"), child("b", "n")];
    const result = resolveAndRecenterChecked(nodes, edges, new Set(["a", "b"]), buildGenerations(nodes, edges));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.nodes.find(n => n.id === "n")!.x).toBeCloseTo(168.4, 0);
  });

  it("moves a new child toward its parents as far as a fixed sibling on its left allows", () => {
    // The fixed sibling e stays at 500, and the new child keeps its place to the right of e.
    const nodes = [person("a", "male", 120, 0, true), person("b", "female", 216.8, 0, true),
      person("e", "male", 500, 1), person("n", "female", 800, 1)];
    const edges = [couple("a", "b"), child("a", "e"), child("b", "e"), child("a", "n"), child("b", "n")];
    const result = resolveAndRecenterChecked(nodes, edges, new Set(["a", "b", "e"]), buildGenerations(nodes, edges));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const byId = new Map(result.nodes.map(n => [n.id, n]));
    expect(byId.get("e")!.x).toBe(500);
    expect(byId.get("n")!.x).toBeCloseTo(500 + NODE_GAP, 1);
  });
});
