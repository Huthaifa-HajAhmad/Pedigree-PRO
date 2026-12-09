import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { resolveAndRecenterChecked } from "../lib/layout-engine";
import { buildGenerations } from "../lib/layout-generations";
import { buildAdjacency } from "../lib/layout-shared";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";
import { orderClustersByParentBarycentre } from "../lib/crossing-initial-order";
import { GEN_GRID } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

const large = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));
const CHILD_ROW = GEN_GRID * 2;

function node(id: string, x: number, y = GEN_GRID): LayoutNode {
  return { id, x, y };
}

function parentChild(parentId: string, childId: string): EdgeSubset {
  return { id: parentId + "-" + childId, type: "parent-child", sourceId: parentId, targetId: childId };
}

function couple(a: string, b: string): EdgeSubset {
  return { id: a + "-" + b, type: "couple", sourceId: a, targetId: b };
}

/** Runs the ordering on the given clusters and returns the reordered clusters. */
function reorder(clusters: LayoutNode[][], nodes: LayoutNode[], edges: EdgeSubset[]) {
  const adj = buildAdjacency(nodes, edges);
  orderClustersByParentBarycentre(clusters, adj, new Map(nodes.map(n => [n.id, n])));
  return clusters;
}

describe("orderClustersByParentBarycentre", () => {
  it("moves a cluster whose parents sit further left to the front", () => {
    // Cluster A is at x 500 with a parent at 900. Cluster B is at x 600 with a parent at 100.
    const childA = node("childA", 500, CHILD_ROW);
    const childB = node("childB", 600, CHILD_ROW);
    const nodes = [childA, childB, node("pA", 900), node("pB", 100)];
    const edges = [parentChild("pA", "childA"), parentChild("pB", "childB")];
    const clusters = reorder([[childA], [childB]], nodes, edges);
    expect(clusters.map(c => c[0]!.id)).toEqual(["childB", "childA"]);
  });

  it("packs the reordered clusters into the original slots, keeping the first left edge and the gap", () => {
    // The gap between the two original slots is 100 px. It stays between the first and second slots.
    const childA = node("childA", 500, CHILD_ROW);
    const childB = node("childB", 600, CHILD_ROW);
    const nodes = [childA, childB, node("pA", 900), node("pB", 100)];
    const edges = [parentChild("pA", "childA"), parentChild("pB", "childB")];
    reorder([[childA], [childB]], nodes, edges);
    expect(childB.x).toBe(500);
    expect(childA.x).toBe(600);
  });

  it("moves a couple as one unit, keeping the spacing between its partners", () => {
    const partnerLeft = node("l1", 500, CHILD_ROW);
    const partnerRight = node("l2", 596.8, CHILD_ROW);
    const other = node("o1", 800, CHILD_ROW);
    const nodes = [partnerLeft, partnerRight, other, node("pOther", 50), node("pLeft", 900)];
    const edges = [couple("l1", "l2"), parentChild("pOther", "o1"), parentChild("pLeft", "l1")];
    const clusters = reorder([[partnerLeft, partnerRight], [other]], nodes, edges);
    expect(clusters[0]!.map(n => n.id)).toEqual(["o1"]);
    expect(clusters[1]!.map(n => n.id)).toEqual(["l1", "l2"]);
    expect(partnerRight.x - partnerLeft.x).toBeCloseTo(96.8);
  });
});

describe("edit path crossings", () => {
  // Same generator as test/performance/fixtures.mjs, so the 200-person case matches the benchmark.
  function makeDense(n: number) {
    let seed = 20261203;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const person = (i: number, x: number, y: number) =>
      ({ ...large.nodes[0], id: "p" + i, type: i % 2 ? "female" : "male", x, y }) as PedigreeNode;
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
        [order[i], order[j]] = [order[j]!, order[i]!];
      }
      parents = order.map((family, i) => [people[2 * family]!, people[2 * order[(i + 1) % order.length]! + 1]!]);
      for (const [a, b] of parents) edges.push(edge("couple", a!, b!));
    }
    return { nodes, edges };
  }

  function countCrossings(nodes: { id: string; x: number; y: number }[], edges: PedigreeEdge[]) {
    const pos = new Map(nodes.map(n => [n.id, n]));
    const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
      (ry - py) * (qx - px) > (qy - py) * (rx - px);
    const segs = edges.map(e => [e.sourceId, e.targetId] as const).filter(([s, t]) => pos.has(s) && pos.has(t));
    let count = 0;
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        const [s1, t1] = segs[i]!;
        const [s2, t2] = segs[j]!;
        if (new Set([s1, t1, s2, t2]).size < 4) continue;
        const [a, b, c, d] = [pos.get(s1)!, pos.get(t1)!, pos.get(s2)!, pos.get(t2)!];
        const cross = ccw(a.x, a.y, c.x, c.y, d.x, d.y) !== ccw(b.x, b.y, c.x, c.y, d.x, d.y)
          && ccw(a.x, a.y, b.x, b.y, c.x, c.y) !== ccw(a.x, a.y, b.x, b.y, d.x, d.y);
        if (cross) count++;
      }
    }
    return count;
  }

  it("leaves fewer crossings on a 200-person edit than the x-order start did", () => {
    const { nodes, edges } = makeDense(200);
    const genOf = buildGenerations(nodes, edges);
    const result = resolveAndRecenterChecked(nodes, edges, undefined, genOf);
    if (!result.ok) throw new Error("edit failed without bounds");
    // The x-order start left 3,780 crossings on this fixture before the barycentre order.
    expect(countCrossings(result.nodes, edges)).toBeLessThan(3780);
  });
});
