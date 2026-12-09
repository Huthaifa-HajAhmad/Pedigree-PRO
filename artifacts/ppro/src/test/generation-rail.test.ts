import { describe, expect, it } from "vitest";
import { buildRailStructure, layoutRails } from "@/features/pedigree-editor/context/use-generation-rail";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const baseNode = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number): PedigreeNode => ({ id, x, y, type: "male", ...baseNode });
const couple = (id: string, a: string, b: string): PedigreeEdge => ({ id, type: "couple", sourceId: a, targetId: b });

const NODE_SIZE = 44;
const HALF = NODE_SIZE / 2;
const NUMERAL_WIDTH = 24;
const NUMERAL_HALF_HEIGHT = 9;

// The numeral box for one entry, as the canvas draws it: left of the rail line, centred on the row.
function numeralBoxes(rails: ReturnType<typeof layoutRails>, railX: number) {
  return rails.flatMap((rail) => {
    const lineX = rail.minX - 50 + (railX - 44);
    const x = lineX - 34;
    return rail.entries.map(({ y }) => ({ x0: x, x1: x + NUMERAL_WIDTH, y0: y - NUMERAL_HALF_HEIGHT, y1: y + NUMERAL_HALF_HEIGHT }));
  });
}

function overlapsAnyPerson(box: { x0: number; x1: number; y0: number; y1: number }, nodes: PedigreeNode[]): boolean {
  return nodes.some((n) =>
    box.x0 < n.x + HALF && box.x1 > n.x - HALF && box.y0 < n.y + HALF && box.y1 > n.y - HALF,
  );
}

describe("generation rail placement", () => {
  // Family A (a1, a2) sits on the same row as family B (b1, b2). Family B's numeral, drawn
  // left of b1, would sit on top of a2.
  const nodes = [person("a1", 100, 120), person("a2", 200, 120), person("b1", 250, 120), person("b2", 350, 120)];
  const edges = [couple("ca", "a1", "a2"), couple("cb", "b1", "b2")];

  it("keeps every generation numeral clear of every person symbol", () => {
    const rails = layoutRails(buildRailStructure(nodes, edges), nodes, 44, NODE_SIZE);
    for (const box of numeralBoxes(rails, 44)) {
      expect(overlapsAnyPerson(box, nodes)).toBe(false);
    }
  });

  it("moves all rails to one shared column left of every person when families clash", () => {
    const rails = layoutRails(buildRailStructure(nodes, edges), nodes, 44, NODE_SIZE);
    expect(rails).toHaveLength(1);
    expect(rails[0]!.minX).toBe(100);
  });

  it("merges numerals that name the same row in the shared column", () => {
    const rails = layoutRails(buildRailStructure(nodes, edges), nodes, 44, NODE_SIZE);
    expect(rails[0]!.entries.map((e) => e.roman)).toEqual(["I"]);
  });

  it("keeps each family's own rail when no numeral would touch a person", () => {
    const farNodes = [person("a1", 100, 120), person("a2", 200, 120), person("b1", 600, 120), person("b2", 700, 120)];
    const rails = layoutRails(buildRailStructure(farNodes, edges), farNodes, 44, NODE_SIZE);
    expect(rails.map((r) => r.minX)).toEqual([100, 600]);
  });
});

// Small seeded pseudo-random generator, so the scenes below are the same on every run.
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

// A scene of people in four rows, with some couples in each row and some child links between rows.
// Positions are whole numbers, so people land exactly on the edges of a numeral box now and then.
function randomScene(seed: number): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const random = seededRandom(seed);
  const pick = (max: number) => Math.floor(random() * max);
  const count = 4 + pick(30);
  const nodes = Array.from({ length: count }, (_, i) => person(`n${i}`, 40 + pick(40) * 10, 120 + pick(4) * 120));
  const edges: PedigreeEdge[] = [];
  for (let i = 0; i < count; i++) {
    const a = pick(count);
    const b = pick(count);
    if (a === b) continue;
    if (nodes[a]!.y === nodes[b]!.y && random() < 0.5) edges.push(couple(`c${i}`, nodes[a]!.id, nodes[b]!.id));
    else edges.push({ id: `p${i}`, type: "parent-child", sourceId: nodes[a]!.id, targetId: nodes[b]!.id });
  }
  return { nodes, edges };
}

describe("generation rail output on random scenes", () => {
  // Pins the rails for many scenes. Any change to how numerals are placed shows up in this snapshot.
  it("keeps the rails for each random scene the same", () => {
    const summary = Array.from({ length: 40 }, (_, seed) => {
      const { nodes, edges } = randomScene(seed + 1);
      const rails = layoutRails(buildRailStructure(nodes, edges), nodes, 44, NODE_SIZE);
      return rails.map((r) => ({ id: r.id, minX: r.minX, entries: r.entries.map((e) => [e.roman, e.y, e.genIdx]) }));
    });
    expect(summary).toMatchSnapshot();
  });
});
