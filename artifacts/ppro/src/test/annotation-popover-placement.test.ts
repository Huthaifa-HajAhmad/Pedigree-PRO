import { describe, expect, it } from "vitest";
import { computePopoverPlacement } from "@/features/pedigree-editor/overlay/annotation-popover/use-popover-position";

const WINDOW = { width: 1000, height: 800 };

describe("computePopoverPlacement", () => {
  it("sits 12px to the right of the anchor when there is room", () => {
    const anchor = { left: 100, right: 200, top: 300, height: 40 };
    expect(computePopoverPlacement(anchor, 300, WINDOW)).toEqual({ x: 212, y: 170, placement: "right" });
  });

  it("flips to the left of the anchor when the right side is full", () => {
    const anchor = { left: 800, right: 900, top: 300, height: 40 };
    expect(computePopoverPlacement(anchor, 300, WINDOW)).toEqual({ x: 488, y: 170, placement: "left" });
  });

  it("keeps the popover at least 8px from the top of the window", () => {
    const anchor = { left: 100, right: 200, top: 0, height: 20 };
    expect(computePopoverPlacement(anchor, 300, WINDOW).y).toBe(8);
  });

  it("keeps the popover at least 8px above the bottom of the window", () => {
    const anchor = { left: 100, right: 200, top: 780, height: 20 };
    expect(computePopoverPlacement(anchor, 300, WINDOW).y).toBe(800 - 300 - 8);
  });
});
