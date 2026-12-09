import { describe, expect, it } from "vitest";
import { freeSlashX } from "@/features/pedigree-editor/canvas/crossing-bridges";

const RADIUS = 6;
const REACH = 5;

describe("divorced slash marks", () => {
  it("keeps the preferred spot when no hop is near it", () => {
    expect(freeSlashX(200, [], RADIUS, REACH, 100, 300)).toBe(200);
  });

  it("moves the slash off a hop that sits on its preferred spot", () => {
    const x = freeSlashX(200, [200], RADIUS, REACH, 100, 300);
    expect(x).not.toBeNull();
    expect(Math.abs(x! - 200)).toBeGreaterThan(RADIUS + REACH);
  });

  it("keeps the slash inside the line", () => {
    const x = freeSlashX(295, [295], RADIUS, REACH, 100, 300);
    expect(x).not.toBeNull();
    expect(x!).toBeLessThanOrEqual(300 - REACH);
  });

  it("returns null when hops leave no free spot on the line", () => {
    const hops = Array.from({ length: 30 }, (_, i) => 100 + i * 7);
    expect(freeSlashX(200, hops, RADIUS, REACH, 100, 300)).toBeNull();
  });
});
