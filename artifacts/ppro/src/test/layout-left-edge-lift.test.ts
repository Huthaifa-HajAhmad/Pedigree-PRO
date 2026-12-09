import { describe, it, expect } from "vitest";
import { resolveAllCollisionsChecked } from "../lib/layout-engine";
import type { LayoutNode } from "../lib/layout-shared";
import { GEN_GRID, NODE_GAP } from "@/features/pedigree-editor/canvas/types";

// Every person is in one generation row. The pinned or excluded ids are passed as excluded ids,
// the same way the arrange path passes its pinned people.
function resolveRow(nodes: LayoutNode[], fixedIds: string[]) {
  const genIndexOf = new Map(nodes.map(n => [n.id, 0]));
  return resolveAllCollisionsChecked(nodes, [], new Set(fixedIds), NODE_GAP, GEN_GRID, genIndexOf);
}

describe("left edge lift for unpinned people", () => {
  it("lifts an unpinned person left of the grid when a pinned person is in the row", () => {
    const nodes: LayoutNode[] = [{ id: "p", x: 500, y: GEN_GRID, pinned: true }, { id: "u", x: 60, y: GEN_GRID }];
    const result = resolveRow(nodes, ["p"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.nodes.find(n => n.id === "u")!.x).toBe(GEN_GRID);
    expect(result.nodes.find(n => n.id === "p")!.x).toBe(500);
  });

  it("reports a pinned conflict and moves no one when the lift would crowd a pinned person", () => {
    const nodes: LayoutNode[] = [{ id: "p", x: 130, y: GEN_GRID, pinned: true }, { id: "u", x: 60, y: GEN_GRID }];
    const result = resolveRow(nodes, ["p"]);
    expect(result).toEqual({ ok: false, reason: "pinned_conflict", nodeIds: ["p"] });
    expect(nodes.find(n => n.id === "p")!.x).toBe(130);
  });

  it("leaves the row alone when an excluded person that is not pinned is present", () => {
    const nodes: LayoutNode[] = [{ id: "e", x: 400, y: GEN_GRID }, { id: "u", x: 60, y: GEN_GRID }];
    const result = resolveRow(nodes, ["e"]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.nodes.find(n => n.id === "u")!.x).toBe(60);
  });
});
