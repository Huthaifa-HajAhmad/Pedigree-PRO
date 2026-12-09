import { describe, it, expect } from "vitest";
import { liftMovableToTop } from "../lib/layout-top-edge";
import type { LayoutNode } from "../lib/layout-shared";

const GRID = 120;

function node(id: string, y: number, pinned = false): LayoutNode {
  return { id, x: 0, y, pinned };
}

describe("liftMovableToTop", () => {
  it("moves the movable people down so the highest one sits on the grid line, keeping spacing", () => {
    const result = liftMovableToTop([node("a", 90), node("b", 330)], n => !!n.pinned, GRID);
    expect(result.map(n => n.y)).toEqual([120, 360]);
  });

  it("never moves a fixed person, even when it sits above the line", () => {
    const result = liftMovableToTop([node("p", 60, true), node("a", 90)], n => !!n.pinned, GRID);
    expect(result.map(n => n.y)).toEqual([60, 120]);
  });

  it("returns the same array when no movable person is above the line", () => {
    const nodes = [node("a", 120), node("b", 240)];
    expect(liftMovableToTop(nodes, n => !!n.pinned, GRID)).toBe(nodes);
  });

  it("does not change the input objects", () => {
    const a = node("a", 90);
    liftMovableToTop([a], n => !!n.pinned, GRID);
    expect(a.y).toBe(90);
  });
});
