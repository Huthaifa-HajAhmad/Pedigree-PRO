import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { resolveAllCollisionsChecked, resolveAndRecenterChecked } from "../lib/layout-engine";
import type { DocumentBounds } from "../lib/layout-bounds";
import { computeAutoLayoutChecked } from "../lib/auto-layout";
import { EPSILON } from "../lib/layout-shared";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

const large = JSON.parse(fs.readFileSync(path.resolve(__dirname, "fixtures/large-pedigree.json"), "utf8"));
const bounds: DocumentBounds = { maxX: 5000, maxY: 5000 };

/** Checks one person placed in generation 0 at the given y, using generation indexes (no Y snapping). */
function checkOneRowAt(y: number) {
  const nodes = [{ id: "a", x: 120, y }] as PedigreeNode[];
  const genOf = new Map([["a", 0]]);
  return resolveAllCollisionsChecked(nodes, [] as PedigreeEdge[], undefined, NODE_GAP, GEN_GRID, genOf,
    undefined, undefined, undefined, undefined, undefined, bounds);
}

describe("top document edge", () => {
  it("moves an unpinned person whose centre is above the generation grid down onto it", () => {
    const result = checkOneRowAt(GEN_GRID - 30);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.nodes[0]!.y).toBe(GEN_GRID);
  });

  it("reports a pinned person above the generation grid, and only that person", () => {
    const nodes = [{ id: "a", x: 120, y: GEN_GRID - 30, pinned: true }, { id: "b", x: 400, y: GEN_GRID - 30 }] as PedigreeNode[];
    const genOf = new Map([["a", 0], ["b", 0]]);
    const result = resolveAllCollisionsChecked(nodes, [] as PedigreeEdge[], undefined, NODE_GAP, GEN_GRID, genOf,
      undefined, undefined, undefined, undefined, undefined, bounds);
    expect(result).toEqual({ ok: false, reason: "document_bounds_exceeded", nodeIds: ["a"] });
  });

  it("keeps the spacing between rows when it moves the unpinned layout down", () => {
    const nodes = [{ id: "a", x: 120, y: 0 }, { id: "b", x: 120, y: 240 }] as PedigreeNode[];
    const genOf = new Map([["a", 0], ["b", 2]]);
    const result = resolveAllCollisionsChecked(nodes, [] as PedigreeEdge[], undefined, NODE_GAP, GEN_GRID, genOf,
      undefined, undefined, undefined, undefined, undefined, bounds);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.nodes.map(n => n.y)).toEqual([GEN_GRID, GEN_GRID + 240]);
  });

  it("leaves a person above the grid where it is when no document size is set", () => {
    const nodes = [{ id: "a", x: 120, y: GEN_GRID - 30 }] as PedigreeNode[];
    const result = resolveAllCollisionsChecked(nodes, [] as PedigreeEdge[], undefined, NODE_GAP, GEN_GRID, new Map([["a", 0]]));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.nodes[0]!.y).toBe(GEN_GRID - 30);
  });

  it("accepts a person exactly on the generation grid", () => {
    expect(checkOneRowAt(GEN_GRID).ok).toBe(true);
  });

  it("accepts a person within the shared float tolerance above the grid", () => {
    expect(checkOneRowAt(GEN_GRID - EPSILON / 2).ok).toBe(true);
  });

  it("edits move an unpinned person above the grid down onto it", () => {
    const nodes = [{ id: "a", x: 120, y: 0 }] as PedigreeNode[];
    const result = resolveAndRecenterChecked(nodes, [] as PedigreeEdge[], undefined, new Map([["a", 0]]), undefined, undefined,
      NODE_GAP, GEN_GRID, undefined, undefined, undefined, undefined, bounds);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.nodes[0]!.y).toBe(GEN_GRID);
  });

  it("edits report a pinned person above the grid, and only that person", () => {
    const nodes = [{ id: "a", x: 120, y: GEN_GRID - 30, pinned: true }, { id: "b", x: 400, y: GEN_GRID - 30 }] as PedigreeNode[];
    const result = resolveAndRecenterChecked(nodes, [] as PedigreeEdge[], undefined, new Map([["a", 0], ["b", 0]]), undefined, undefined,
      NODE_GAP, GEN_GRID, undefined, undefined, undefined, undefined, bounds);
    expect(result).toEqual({ ok: false, reason: "document_bounds_exceeded", nodeIds: ["a"] });
  });

  it("arrange lifts an unpinned parent above the grid onto it before reporting bounds, with a pinned child below", () => {
    const nodes = [
      { id: "f", x: 300, y: 0 },
      { id: "c", x: 300, y: GEN_GRID, pinned: true },
    ] as PedigreeNode[];
    const edges = [{ id: "fc", sourceId: "f", targetId: "c", type: "parent-child" }] as PedigreeEdge[];
    const result = computeAutoLayoutChecked(nodes, edges, true, { enableCache: false }, undefined, bounds);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.nodes.find(n => n.id === "f")!.y).toBe(GEN_GRID);
    expect(result.nodes.find(n => n.id === "c")!.y).toBe(GEN_GRID);
  });

  it("accepts a normal arranged pedigree whose top row sits on the grid", () => {
    const result = computeAutoLayoutChecked(large.nodes, large.edges, false, { enableCache: false }, undefined,
      { maxX: 1e6, maxY: 1e6 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Math.min(...result.nodes.map(n => n.y))).toBe(GEN_GRID);
  });
});
