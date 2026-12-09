import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { buildGenerations } from "@/lib/layout-generations";
import { useGenerationRailEntries } from "@/features/pedigree-editor/context/use-generation-rail";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

vi.mock("@/lib/layout-generations", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/layout-generations")>();
  const real = original.buildGenerations;
  return { ...original, buildGenerations: vi.fn((nodes: Parameters<typeof real>[0], edges: Parameters<typeof real>[1]) => real(nodes, edges)) };
});

const spy = vi.mocked(buildGenerations);

function person(id: string, x: number, y: number): PedigreeNode {
  return { id, x, y, type: "male" } as PedigreeNode;
}

const edges = [
  { id: "c", sourceId: "dad", targetId: "mum", type: "couple" },
  { id: "p1", sourceId: "dad", targetId: "kid", type: "parent-child" },
  { id: "p2", sourceId: "mum", targetId: "kid", type: "parent-child" },
] as PedigreeEdge[];

const family = [person("dad", 100, 0), person("mum", 200, 0), person("kid", 150, 120)];

describe("generation rail", () => {
  it("labels each generation of a family with Roman numerals at its average height", () => {
    const { result } = renderHook(() => useGenerationRailEntries(family, edges));
    expect(result.current).toEqual([
      { id: "fam_0", minX: 100, entries: [
        { roman: "I", y: 0, genIdx: 1 },
        { roman: "II", y: 120, genIdx: 2 },
      ] },
    ]);
  });

  it("follows moved people without recomputing generations when only positions change", () => {
    const { result, rerender } = renderHook(({ nodes }) => useGenerationRailEntries(nodes, edges), {
      initialProps: { nodes: family },
    });
    const callsAfterFirstRender = spy.mock.calls.length;

    const dragged = family.map((n) => (n.id === "kid" ? { ...n, x: 40, y: 140 } : n));
    rerender({ nodes: dragged });

    expect(spy.mock.calls.length).toBe(callsAfterFirstRender);
    expect(result.current[0]!.minX).toBe(40);
    expect(result.current[0]!.entries[1]!.y).toBe(140);
  });

  it("recomputes generations when a person is added", () => {
    const { rerender } = renderHook(({ nodes }) => useGenerationRailEntries(nodes, edges), {
      initialProps: { nodes: family },
    });
    const callsAfterFirstRender = spy.mock.calls.length;

    rerender({ nodes: [...family, person("stranger", 500, 0)] });

    expect(spy.mock.calls.length).toBe(callsAfterFirstRender + 1);
  });
});
