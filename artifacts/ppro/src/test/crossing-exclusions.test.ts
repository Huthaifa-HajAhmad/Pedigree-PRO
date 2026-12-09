import { describe, expect, it } from "vitest";
import { computeVerticalCrossingYCoordinates } from "@/features/pedigree-editor/canvas/crossing-coordinates";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const baseNode = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number, type: PedigreeNode["type"] = "male"): PedigreeNode =>
  ({ id, x, y, type, ...baseNode });

const HALF_SYMBOL = 22;

// True when a point lies inside any person symbol.
function insideSymbol(x: number, y: number, nodes: PedigreeNode[]): boolean {
  return nodes.some((n) => Math.abs(n.x - x) < HALF_SYMBOL && Math.abs(n.y - y) < HALF_SYMBOL);
}

describe("crossings that fall inside a person symbol", () => {
  // Couple a–b on row y=120 with g between them: its loop runs below the row and a vertical
  // drop at x=400 crosses it. The layout moves the loop off any symbol, so no hop may sit on a symbol.
  const base = [person("a", 100, 120), person("g", 300, 120, "female"), person("b", 500, 120), person("x", 400, 400)];
  const edges: PedigreeEdge[] = [{ id: "loop", type: "couple", sourceId: "a", targetId: "b" }];

  it("finds the loop crossing on the plain layout", () => {
    expect(computeVerticalCrossingYCoordinates(400, 130, 390, edges, base, undefined, 44)).toHaveLength(1);
  });

  it("never returns a hop whose point lies inside a person symbol, even with a person placed on the crossing", () => {
    const [y0] = computeVerticalCrossingYCoordinates(400, 130, 390, edges, base, undefined, 44);
    const withPerson = [...base, person("q", 400, y0!, "female")];
    const crossings = computeVerticalCrossingYCoordinates(400, 130, 390, edges, withPerson, undefined, 44);
    for (const y of crossings) {
      expect(insideSymbol(400, y, withPerson)).toBe(false);
    }
  });
});

describe("collinear loops", () => {
  it("gives overlapping loops on one row different heights, so a drop gets two separate hops", () => {
    // Loop a–b (100 to 500) and loop c–d (200 to 600) share row y=120 and overlap between 200 and 500.
    // Their tracks differ, so their horizontal lines never lie on top of each other.
    const nodes = [
      person("a", 100, 120), person("c", 200, 120, "female"), person("g", 300, 120, "female"),
      person("h", 400, 120, "female"), person("b", 500, 120), person("d", 600, 120, "female"),
    ];
    const edges: PedigreeEdge[] = [
      { id: "ab", type: "couple", sourceId: "a", targetId: "b" },
      { id: "cd", type: "couple", sourceId: "c", targetId: "d" },
    ];
    const crossings = computeVerticalCrossingYCoordinates(350, 130, 400, edges, nodes, undefined, 44);
    expect(crossings).toHaveLength(2);
    expect(Math.abs(crossings[0]! - crossings[1]!)).toBeGreaterThanOrEqual(8);
  });
});
