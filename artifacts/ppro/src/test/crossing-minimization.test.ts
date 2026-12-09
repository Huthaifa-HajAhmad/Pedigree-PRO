import { describe, expect, it, vi } from "vitest";
import { minimizeCrossings } from "../lib/crossing-minimization";
import type { EdgeSubset, LayoutNode } from "../lib/layout-shared";

describe("crossing minimization", () => {
  it("leaves an edge-free row unchanged without examining its generations", () => {
    const nodes: LayoutNode[] = [{ id: "a", x: 10, y: 0 }, { id: "b", x: 20, y: 0 }];
    const generations = new Map([["a", 0], ["b", 0]]);
    const readGeneration = vi.spyOn(generations, "get");
    const result = minimizeCrossings(nodes, [], generations);
    expect(result).toEqual(nodes);
    expect(result).not.toBe(nodes);
    expect(result[0]).not.toBe(nodes[0]);
    expect(readGeneration).not.toHaveBeenCalled();
  });

  it("reduces crossings while keeping pinned people fixed", () => {
    const nodes: LayoutNode[] = [
      { id: "p1", x: 0, y: 0, pinned: true }, { id: "p2", x: 100, y: 0, pinned: true },
      { id: "c1", x: 100, y: 100 }, { id: "c2", x: 0, y: 100 },
    ];
    const edges: EdgeSubset[] = [
      { id: "e1", sourceId: "p1", targetId: "c1", type: "parent-child" },
      { id: "e2", sourceId: "p2", targetId: "c2", type: "parent-child" },
    ];
    const generations = new Map(nodes.map(n => [n.id, n.y]));
    const result = minimizeCrossings(nodes, edges, generations);
    expect(result.map(n => n.x)).toEqual([0, 100, 0, 100]);
    expect(nodes.map(n => n.x)).toEqual([0, 100, 100, 0]);
    expect(minimizeCrossings(nodes, edges, generations, new Set(["c1"])).map(n => n.x)).toEqual([0, 100, 100, 0]);
  });

  it("leaves equal-scoring choices in their original order", () => {
    const nodes: LayoutNode[] = [{ id: "a", x: 0, y: 0 }, { id: "b", x: 100, y: 0 }, { id: "c", x: 0, y: 100 }];
    const edges: EdgeSubset[] = [{ id: "e", sourceId: "a", targetId: "c", type: "parent-child" }];
    expect(minimizeCrossings(nodes, edges, new Map(nodes.map(n => [n.id, n.y]))).map(n => n.x)).toEqual([0, 100, 0]);
  });
});
