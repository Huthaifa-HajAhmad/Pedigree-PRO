import { describe, expect, it } from "vitest";
import { svgToCustomPath } from "@/lib/exporters/path-points";

// Maps canvas units to slide inches with a scale of 0.01 and an offset of (1, 2).
const toSlide = (x: number, y: number) => ({ x: 1 + x * 0.01, y: 2 + y * 0.01 });

describe("svgToCustomPath", () => {
  it("turns a straight run into moveTo and lineTo points relative to its box", () => {
    const path = svgToCustomPath("M 100 100 L 300 100", toSlide, 0.01);
    expect(path.points).toEqual([
      { x: 0, y: 0, moveTo: true },
      { x: 2, y: 0 },
    ]);
    expect(path.x).toBeCloseTo(2);
    expect(path.y).toBeCloseTo(3);
  });

  it("turns a semicircular hop into an arc that sweeps 180 degrees through the top when sweep is 1", () => {
    // From (100, 100) to (300, 100) with radius 6: the hop centre is (200, 100), the start is at 180 degrees.
    const path = svgToCustomPath("M 100 100 L 194 100 A 6 6 0 0 1 206 100 L 300 100", toSlide, 0.01);
    const arc = path.points.find((p) => "curve" in p);
    expect(arc).toBeDefined();
    if (!arc || !("curve" in arc)) throw new Error("expected an arc point");
    expect(arc.curve.type).toBe("arc");
    expect(arc.curve.stAng).toBe(180);
    expect(arc.curve.swAng).toBe(180);
    expect(arc.curve.hR).toBeCloseTo(0.06);
    expect(arc.curve.wR).toBeCloseTo(0.06);
  });

  it("sweeps the other way (negative angle) when sweep is 0", () => {
    const path = svgToCustomPath("M 100 100 L 194 100 A 6 6 0 0 0 206 100 L 300 100", toSlide, 0.01);
    const arc = path.points.find((p) => "curve" in p);
    if (!arc || !("curve" in arc)) throw new Error("expected an arc point");
    expect(arc.curve.swAng).toBe(-180);
  });
});
