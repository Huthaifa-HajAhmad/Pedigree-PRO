import { describe, expect, it } from "vitest";
import { nodesNearRow } from "@/features/pedigree-editor/canvas/row-index";
import { getIntermediateNodes } from "@/features/pedigree-editor/canvas/intermediate-nodes";
import { ROW_TOLERANCE } from "@/lib/layout-rows";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const baseNode = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", type: "male" as const };

// A small seeded generator, so every run tests the same people.
function seededRandom(seed: number) {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

function randomPeople(count: number, seed: number): { nodes: PedigreeNode[]; offsets: Map<string, number> } {
  const random = seededRandom(seed);
  const nodes: PedigreeNode[] = Array.from({ length: count }, (_, i) => ({
    ...baseNode, id: `n${i}`, x: Math.round(random() * 1200), y: 120 + Math.floor(random() * 4) * 120,
  }));
  const offsets = new Map(nodes.filter((_, i) => i % 3 === 0).map((n) => [n.id, Math.round(random() * 20) - 10]));
  return { nodes, offsets };
}

describe("row index", () => {
  it("returns the same people as a full scan, for every query height", () => {
    const { nodes, offsets } = randomPeople(300, 7);
    const random = seededRandom(11);
    for (let q = 0; q < 300; q++) {
      const y = 100 + random() * 500;
      const expected = nodes
        .filter((n) => Math.abs(n.y + (offsets.get(n.id) ?? 0) - y) <= ROW_TOLERANCE)
        .map((n) => n.id)
        .sort();
      const actual = nodesNearRow(nodes, offsets, y, ROW_TOLERANCE).map((n) => n.id).sort();
      expect(actual).toEqual(expected);
    }
  });

  it("gives the same intermediate people as the definition: same row and strictly between", () => {
    const { nodes, offsets } = randomPeople(200, 3);
    // Put both ends on the same row, so the query does not return early.
    const a = nodes[0]!;
    const b = { ...nodes[1]!, y: a.y };
    nodes[1] = b;
    offsets.delete(b.id);
    const y1 = a.y + (offsets.get(a.id) ?? 0);
    const expected = nodes
      .filter((n) => n.id !== a.id && n.id !== b.id)
      .filter((n) => Math.abs(n.y + (offsets.get(n.id) ?? 0) - y1) <= ROW_TOLERANCE)
      .filter((n) => n.x > Math.min(a.x, b.x) + 5 && n.x < Math.max(a.x, b.x) - 5)
      .map((n) => n.id)
      .sort();
    const actual = getIntermediateNodes(a, b, nodes, offsets).map((n) => n.id).sort();
    expect(actual).toEqual(expected);
  });
});
