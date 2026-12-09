import { describe, expect, it } from "vitest";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { minimapBounds, viewportRect } from "@/features/pedigree-editor/overlay/minimap/minimap-geometry";

describe("minimapBounds", () => {
  it("adds a 60-unit margin around the nodes", () => {
    expect(minimapBounds([{ x: 100, y: 50 }, { x: 300, y: 250 }])).toEqual({ minX: 40, minY: -10, W: 320, H: 320 });
  });

  it("falls back to a fixed 1400 x 900 area when there are no nodes", () => {
    expect(minimapBounds([])).toEqual({ minX: -60, minY: -60, W: 1520, H: 1020 });
  });
});

describe("viewportRect", () => {
  it("wraps the on-screen nodes and leaves off-screen ones out", () => {
    const rect = viewportRect([{ x: 0, y: 0 }, { x: 1000, y: 0 }], { x: 0, y: 0 }, 400, 300);
    const half = NODE_SIZE / 2;
    expect(rect).toEqual({ x: -half, y: -half, w: half + NODE_SIZE, h: half + NODE_SIZE });
  });

  it("falls back to the raw viewport when no node is on screen", () => {
    expect(viewportRect([{ x: 5000, y: 5000 }], { x: 0, y: 0 }, 400, 300)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });
});
