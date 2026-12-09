import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolveAndRecenterChecked } from "../lib/layout-engine";
import { buildGenerations } from "../lib/layout-generations";
import { computeAutoLayoutChecked } from "../lib/auto-layout";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

// Counts each relationship map built by the layout code. The wrapper sees every call
// made through the shared module, from layout-engine, auto-layout and crossing-minimization.
const adjacencyBuilds = vi.hoisted(() => ({ count: 0 }));

vi.mock("../lib/layout-shared", async importOriginal => {
  const actual = await importOriginal<typeof import("../lib/layout-shared")>();
  return {
    ...actual,
    buildAdjacency: (...args: Parameters<typeof actual.buildAdjacency>) => {
      adjacencyBuilds.count++;
      return actual.buildAdjacency(...args);
    },
  };
});

// Same generator as test/performance/fixtures.mjs, so the test and the benchmark use the same input.
function makeDense(n: number): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  let seed = 20261203;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const person = (i: number, x: number, y: number) =>
    ({ id: "p" + i, type: i % 2 ? "female" : "male", x, y }) as PedigreeNode;
  const edge = (type: "couple" | "parent-child", a: PedigreeNode, b: PedigreeNode) =>
    ({ type, id: a.id + "-" + b.id, sourceId: a.id, targetId: b.id }) as PedigreeEdge;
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
      [order[i]!, order[j]!] = [order[j]!, order[i]!];
    }
    parents = order.map((family, i) => [people[2 * family]!, people[2 * order[(i + 1) % order.length]! + 1]!]);
    for (const [a, b] of parents) edges.push(edge("couple", a!, b!));
  }
  return { nodes, edges };
}

// One layout call makes one relationship map and passes it to every pass that needs it.
const MAX_ADJACENCY_BUILDS = 1;

describe("relationship maps are shared within one layout call", () => {
  beforeEach(() => {
    adjacencyBuilds.count = 0;
  });

  it("builds the relationship map once for one dense 500-person edit", () => {
    const { nodes, edges } = makeDense(500);
    const genIndexOf = buildGenerations(nodes, edges);
    adjacencyBuilds.count = 0;

    const result = resolveAndRecenterChecked(nodes, edges, undefined, genIndexOf);

    expect(result.ok).toBe(true);
    expect(adjacencyBuilds.count).toBe(MAX_ADJACENCY_BUILDS);
  }, 30000);

  it("builds the relationship map once for one dense 500-person arrange", () => {
    const { nodes, edges } = makeDense(500);
    adjacencyBuilds.count = 0;

    const result = computeAutoLayoutChecked(nodes, edges, false, { enableCache: false });

    expect(result.ok).toBe(true);
    expect(adjacencyBuilds.count).toBe(MAX_ADJACENCY_BUILDS);
  }, 30000);
});
