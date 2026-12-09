import { describe, it, expect } from "vitest";
import { resolveAllCollisionsChecked, resolveAndRecenterChecked } from "../lib/layout-engine";
import type { DocumentBounds } from "../lib/layout-bounds";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

// A canvas with its own generation grid, finer than the global one. The limit has no left
// edge of its own, so the layout must use this canvas grid for the left edge.
const CANVAS_GRID = GEN_GRID / 2;
const LIMIT: DocumentBounds = { maxX: 5000, maxY: 5000 };

function person(id: string, x: number, pinned = false): PedigreeNode {
  return { id, type: "male", x, y: CANVAS_GRID, pinned } as PedigreeNode;
}

describe("document bounds on a canvas with its own generation grid", () => {
  it("does not flag people placed on the canvas grid when the canvas grid is finer than the global grid", () => {
    const nodes = [person("a", 10), person("b", 200)];
    const genIndexOf = new Map([["a", 0], ["b", 0]]);

    const result = resolveAllCollisionsChecked(nodes, [], undefined, NODE_GAP, CANVAS_GRID, genIndexOf,
      undefined, undefined, undefined, undefined, undefined, LIMIT);

    expect(result.ok).toBe(true);
  });

  it("does not flag a family edit placed on the canvas grid when the canvas grid is finer than the global grid", () => {
    const father: PedigreeNode = { id: "f", type: "male", x: 10, y: CANVAS_GRID } as PedigreeNode;
    const mother: PedigreeNode = { id: "m", type: "female", x: 200, y: CANVAS_GRID } as PedigreeNode;
    const child: PedigreeNode = { id: "c", type: "male", x: 105, y: CANVAS_GRID * 2 } as PedigreeNode;
    const edges: PedigreeEdge[] = [
      { id: "fm", type: "couple", sourceId: "f", targetId: "m" } as PedigreeEdge,
      { id: "fc", type: "parent-child", sourceId: "f", targetId: "c" } as PedigreeEdge,
      { id: "mc", type: "parent-child", sourceId: "m", targetId: "c" } as PedigreeEdge,
    ];
    const genIndexOf = new Map([["f", 0], ["m", 0], ["c", 1]]);

    const result = resolveAndRecenterChecked([father, mother, child], edges, undefined, genIndexOf,
      undefined, undefined, NODE_GAP, CANVAS_GRID, undefined, undefined, undefined, undefined, LIMIT);

    expect(result.ok).toBe(true);
  });

  it("still reports a pinned person left of the canvas grid", () => {
    const nodes = [person("a", 20, true), person("b", 200)];
    const genIndexOf = new Map([["a", 0], ["b", 0]]);

    const result = resolveAllCollisionsChecked(nodes, [], undefined, NODE_GAP, CANVAS_GRID, genIndexOf,
      undefined, undefined, undefined, undefined, undefined, LIMIT);

    expect(result).toMatchObject({ ok: false, reason: "document_bounds_exceeded" });
    expect(result.ok ? [] : result.nodeIds).toContain("a");
  });
});
