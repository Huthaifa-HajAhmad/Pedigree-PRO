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
