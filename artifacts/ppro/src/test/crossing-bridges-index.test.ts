import { describe, expect, it } from "vitest";
import {
  bridgeRange,
  isBridgeable,
  sortedBy,
  strictlyBetween,
} from "@/features/pedigree-editor/canvas/crossing-bridges";

interface Line { y: number; left: number; right: number }

describe("sorted crossing lookup", () => {
  // A small seeded random generator, so the test is the same on every run.
  function seeded(seed: number) {
    let state = seed;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  }

  it("returns exactly the lines a full scan would return, for many random ranges", () => {
    const random = seeded(7);
    const lines: Line[] = Array.from({ length: 400 }, () => ({ y: random() * 1000, left: random() * 900, right: 900 + random() * 100 }));
    const sorted = sortedBy(lines, (line) => line.y);
    for (let query = 0; query < 300; query++) {
      const from = random() * 1000;
      const to = from + random() * 200;
      const [lo, hi] = bridgeRange(from, to);
      const expected = lines.filter((line) => isBridgeable(line.y, from, to));
      const actual = strictlyBetween(sorted, (line) => line.y, lo, hi).filter((line) => isBridgeable(line.y, from, to));
      expect(new Set(actual)).toEqual(new Set(expected));
    }
  });

  it("returns nothing when the range is too short to hold a crossing clear of both ends", () => {
    const sorted = sortedBy([{ y: 10 }, { y: 11 }], (line) => line.y);
    const [lo, hi] = bridgeRange(10, 13);
    expect(strictlyBetween(sorted, (line) => line.y, lo, hi)).toEqual([]);
  });
});
