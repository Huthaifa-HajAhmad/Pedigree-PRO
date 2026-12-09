import { describe, expect, it } from "vitest";
import { EPSILON } from "@/lib/layout-shared";
import {
  bridgeRun,
  dedupeCrossings,
} from "@/features/pedigree-editor/canvas/crossing-bridges";
import { computeCrossingXCoordinates, computeVerticalCrossingYCoordinates } from "@/features/pedigree-editor/canvas/crossing-coordinates";
import { computeRelationDropY } from "@/features/pedigree-editor/canvas/relation-drop";
import { connectorGeometryKey } from "@/features/pedigree-editor/canvas/connector-geometry-cache";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const baseNode = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number, type: PedigreeNode["type"] = "male"): PedigreeNode =>
  ({ id, x, y, type, ...baseNode });

interface ReadHop { from: number; to: number; rx: number; sweep: string }

// Reads a path built with `M`, `L` and `A` commands. The moving axis is x when `movingAxisIsX`
// is true, otherwise y. Returns every point on that axis and every arc with its end values.
function readPath(d: string, movingAxisIsX: boolean) {
  const tokens = d.trim().split(/\s+/);
  const points: number[] = [];
  const arcs: ReadHop[] = [];
  let current = NaN;
  let i = 0;
  while (i < tokens.length) {
    const op = tokens[i++];
    if (op === "M" || op === "L") {
      const x = Number(tokens[i++]);
      const y = Number(tokens[i++]);
      current = movingAxisIsX ? x : y;
      points.push(current);
    } else if (op === "A") {
      const rx = Number(tokens[i]);
      const sweep = tokens[i + 4]!;
      const x = Number(tokens[i + 5]);
      const y = Number(tokens[i + 6]);
      i += 7;
      const to = movingAxisIsX ? x : y;
      arcs.push({ from: current, to, rx, sweep });
      current = to;
      points.push(to);
    } else {
      throw new Error(`Unexpected token ${op}`);
    }
  }
  return { points, arcs };
}

// Builds a full path for a vertical line at x=50 from y=100 to y=300.
const verticalPath = (crossings: number[], radius = 6) =>
  `M 50 100 ${bridgeRun(50, 100, 300, crossings, radius, false)}`;
// Builds a full path for a horizontal line at y=150 from x=100 to x=400.
const horizontalPath = (crossings: number[], radius = 6) =>
  `M 100 150 ${bridgeRun(150, 100, 400, crossings, radius, true)}`;

describe("bridge geometry", () => {
  it("centres a single hop on its crossing with the configured radius", () => {
    const { arcs } = readPath(verticalPath([150]), false);
    expect(arcs).toHaveLength(1);
    expect(arcs[0]!.from).toBeCloseTo(144, 6);
    expect(arcs[0]!.to).toBeCloseTo(156, 6);
    expect(arcs[0]!.rx).toBe(6);
  });

  it("keeps the hop inside the segment when a crossing is closer to the start than the radius", () => {
    const { points, arcs } = readPath(verticalPath([103]), false);
    expect(Math.min(...points)).toBeGreaterThanOrEqual(100);
    expect(Math.max(...points)).toBeLessThanOrEqual(300);
    // The hop is still centred on the crossing: it shrinks to 3 px instead of overshooting to 97 px.
    expect(arcs[0]!.from).toBeCloseTo(100, 6);
    expect(arcs[0]!.to).toBeCloseTo(106, 6);
    expect(arcs[0]!.rx).toBeCloseTo(3, 6);
  });

  it("shrinks neighbouring hops so their arcs never overlap", () => {
    const { arcs } = readPath(horizontalPath([200, 207]), true);
    expect(arcs).toHaveLength(2);
    const [first, second] = arcs;
    // Each arc runs from its crossing minus its radius to its crossing plus its radius.
    expect(first!.to).toBeLessThanOrEqual(second!.from + 1e-9);
    expect(first!.rx).toBeLessThanOrEqual(3.5 + 1e-9);
    expect(second!.rx).toBeLessThanOrEqual(3.5 + 1e-9);
  });

  it("keeps close hops on a vertical line non-overlapping as well", () => {
    const { arcs } = readPath(verticalPath([150, 155]), false);
    expect(arcs).toHaveLength(2);
    expect(arcs[0]!.to).toBeLessThanOrEqual(arcs[1]!.from + 1e-9);
  });

  it("bulges to the traveller's left: clockwise (sweep 1) going down or right, reversed going up or left", () => {
    expect(readPath(verticalPath([150]), false).arcs[0]!.sweep).toBe("1");
    expect(readPath(horizontalPath([200]), true).arcs[0]!.sweep).toBe("1");
    const upward = `M 50 300 ${bridgeRun(50, 300, 100, [150], 6, false)}`;
    expect(readPath(upward, false).arcs[0]!.sweep).toBe("0");
  });

  it("does not draw any hop when there is no crossing", () => {
    expect(readPath(verticalPath([]), false).arcs).toHaveLength(0);
    expect(verticalPath([])).toBe("M 50 100 L 50 300");
  });
});

describe("crossing values", () => {
  it("merges crossings that differ only by floating point noise", () => {
    expect(dedupeCrossings([184, 184 + 1e-9, 192])).toEqual([184, 192]);
    expect(dedupeCrossings([184, 184 + EPSILON / 2])).toEqual([184]);
  });

  it("keeps crossings that are a real distance apart", () => {
    expect(dedupeCrossings([192, 184])).toEqual([184, 192]);
  });
});

describe("which line gets the bridge", () => {
  // Loop e1 joins a (x=100) and b (x=300) on row y=150, with c between them. Its horizontal line
  // sits at y=184. A straight family couple d-e (x=240 and 260) has child f below. The family
  // drop runs down at x=250 and crosses the loop once.
  const nodes = [
    person("a", 100, 150), person("c", 200, 150), person("b", 300, 150),
    person("d", 240, 150, "female"), person("e", 260, 150, "female"),
    person("f", 250, 300),
  ];
  const edges: PedigreeEdge[] = [
    { id: "e1", type: "couple", sourceId: "a", targetId: "b" },
    { id: "fam", type: "couple", sourceId: "d", targetId: "e" },
    { id: "pc-d", type: "parent-child", sourceId: "d", targetId: "f" },
    { id: "pc-e", type: "parent-child", sourceId: "e", targetId: "f" },
  ];

  it("bridges a drop crossing a loop exactly once (the loop or the drop, not both)", () => {
    const loopSideArcs = computeCrossingXCoordinates(edges[0]!, 184, 100, 300, edges, nodes).includes(250);
    const dropSideArcs = computeVerticalCrossingYCoordinates(250, 150, 278, edges, nodes).includes(184);
    expect(Number(loopSideArcs) + Number(dropSideArcs)).toBe(1);
  });

  it("does not bridge a drop that starts on its own couple line", () => {
    const couple = edges[1]!;
    expect(computeCrossingXCoordinates(couple, 150, 240, 260, edges, nodes)).not.toContain(250);
    expect(computeVerticalCrossingYCoordinates(250, 150, 278, edges, nodes, undefined, 44, false, undefined, couple.id)).toEqual([184]);
  });

  it("does not bridge a drop that only touches the end of a sibling bar", () => {
    // Family 1 has children at x=100 and x=200, so its sibling bar runs from x=100 to x=200 at about y=168.
    const touching = [
      person("p1", 100, 100), person("p2", 200, 100, "female"),
      person("k1", 100, 220), person("k2", 200, 220, "female"),
    ];
    const touchEdges: PedigreeEdge[] = [
      { id: "fam", type: "couple", sourceId: "p1", targetId: "p2" },
      { id: "k1p1", type: "parent-child", sourceId: "p1", targetId: "k1" },
      { id: "k1p2", type: "parent-child", sourceId: "p2", targetId: "k1" },
      { id: "k2p1", type: "parent-child", sourceId: "p1", targetId: "k2" },
      { id: "k2p2", type: "parent-child", sourceId: "p2", targetId: "k2" },
    ];
    // A drop at x=100 runs from y=120 to y=240. It meets the bar only at the bar's left end.
    expect(computeVerticalCrossingYCoordinates(100, 120, 240, touchEdges, touching)).toEqual([]);
  });

  it("does not bridge a drop that runs along a loop's leg and turns at its corner", () => {
    // Loop e2 starts at n2 (x=200). Its leg runs from n2 down to y=184, then turns right.
    // A drop at x=200 only touches that corner, so it is not a crossing.
    const cornerNodes = [
      person("n1", 100, 150), person("n2", 200, 150, "female"), person("n3", 300, 150), person("n4", 400, 150, "female"),
    ];
    const cornerEdges: PedigreeEdge[] = [
      { id: "e1", type: "couple", sourceId: "n1", targetId: "n3" },
      { id: "e2", type: "couple", sourceId: "n2", targetId: "n4" },
    ];
    const crossings = computeVerticalCrossingYCoordinates(200, 150, 250, cornerEdges, cornerNodes);
    expect(crossings).not.toContain(184);
    expect(crossings).toContain(192);
  });

  it("still bridges a loop that is 3 px below the start of a drop", () => {
    // Real layouts can place a loop just under a drop's top. A bridge must still be drawn.
    const cornerNodes = [
      person("n1", 100, 150), person("n2", 200, 150, "female"), person("n3", 300, 150), person("n4", 400, 150, "female"),
    ];
    const cornerEdges: PedigreeEdge[] = [
      { id: "e1", type: "couple", sourceId: "n1", targetId: "n3" },
      { id: "e2", type: "couple", sourceId: "n2", targetId: "n4" },
    ];
    expect(computeVerticalCrossingYCoordinates(250, 181, 250, cornerEdges, cornerNodes)).toContain(184);
  });

  it("recomputes the bridge when a person in the loop is dragged", () => {
    const before = computeVerticalCrossingYCoordinates(250, 150, 250, edges, nodes);
    const moved = nodes.map((n) => (n.id === "b" ? { ...n, x: 200 } : n));
    const after = computeVerticalCrossingYCoordinates(250, 150, 250, edges, moved);
    expect(before).toContain(184);
    expect(after).not.toContain(184);
  });

  it("gives a new geometry key when a person in the loop moves", () => {
    const members = ["a", "b"];
    const before = connectorGeometryKey(nodes, undefined, members, edges);
    const moved = nodes.map((n) => (n.id === "b" ? { ...n, x: 200 } : n));
    expect(connectorGeometryKey(moved, undefined, members, edges)).not.toBe(before);
  });

  it("keeps the loop's drop height consistent with the bridge height", () => {
    expect(computeRelationDropY(nodes[0]!, nodes[2]!, [nodes[1]!], nodes, [], 44)).toBeCloseTo(184, 6);
  });
});
