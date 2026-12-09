import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import { connectorGeometryKey } from "@/features/pedigree-editor/canvas/connector-geometry-cache";
import * as crossingCoordinates from "@/features/pedigree-editor/canvas/crossing-coordinates";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

vi.mock("@/features/pedigree-editor/canvas/crossing-coordinates", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/pedigree-editor/canvas/crossing-coordinates")>();
  return { ...actual, computeVerticalCrossingYCoordinates: vi.fn(actual.computeVerticalCrossingYCoordinates) };
});

const PERSON_GAP = 110;
const ROW_GAP = 120;

function person(id: string, x: number, y: number, type: PedigreeNode["type"]): PedigreeNode {
  return { id, type, x, y, label: id, age: "", affected: false, carrier: false, deceased: false, proband: false };
}

// Rows of six people. Couples are (0,1), (2,3), (4,5) in every row. The children of
// each couple come from the row above, so families cross each other. Each row has
// its own x offset so that x values from different rows never match.
function pedigree(rows: number): CanvasData {
  const perRow = 6;
  const people = Array.from({ length: rows }, (_, g) =>
    Array.from({ length: perRow }, (_, i) =>
      person(`g${g}p${i}`, 120 + i * PERSON_GAP + g * 13, 120 + g * ROW_GAP, i % 2 ? "female" : "male")));
  const nodes = people.flat();
  const edges: PedigreeEdge[] = [];
  for (let g = 0; g < rows; g++) {
    for (let k = 0; k < perRow / 2; k++) {
      edges.push({ id: `couple-${g}-${k}`, type: "couple", sourceId: people[g]![2 * k]!.id, targetId: people[g]![2 * k + 1]!.id });
    }
  }
  for (let g = 0; g + 1 < rows; g++) {
    for (let k = 0; k < perRow / 2; k++) {
      for (const i of [(2 * k + 1) % perRow, (2 * k + 2) % perRow]) {
        const child = people[g + 1]![i]!.id;
        edges.push({ id: `pc-${g}-${k}-${i}-a`, type: "parent-child", sourceId: people[g]![2 * k]!.id, targetId: child });
        edges.push({ id: `pc-${g}-${k}-${i}-b`, type: "parent-child", sourceId: people[g]![2 * k + 1]!.id, targetId: child });
      }
    }
  }
  return { nodes, edges, annotations: [] };
}

function moveNode(canvas: CanvasData, id: string, dx: number, dy = 0): CanvasData {
  return {
    ...canvas,
    nodes: canvas.nodes.map((n) => (n.id === id ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
  };
}

describe("connector geometry key", () => {
  const members = ["g0p0", "g0p1", "g1p1", "g1p2"];

  it("does not change when a person outside the family's rows moves", () => {
    const canvas = pedigree(4);
    const before = connectorGeometryKey(canvas.nodes, undefined, members, canvas.edges);
    const after = connectorGeometryKey(moveNode(canvas, "g3p0", 30).nodes, undefined, members, canvas.edges);
    expect(after).toBe(before);
  });

  it("changes when a person in the family's rows moves", () => {
    const canvas = pedigree(4);
    const before = connectorGeometryKey(canvas.nodes, undefined, members, canvas.edges);
    const after = connectorGeometryKey(moveNode(canvas, "g1p2", 30).nodes, undefined, members, canvas.edges);
    expect(after).not.toBe(before);
  });

  it("changes when a person's data changes without moving, such as a label that changes the label height", () => {
    const { nodes, edges } = pedigree(4);
    const before = connectorGeometryKey(nodes, undefined, members, edges);
    const relabelled = nodes.map((n) => (n.id === "g1p1" ? { ...n, label: "a much longer label" } : n));
    expect(connectorGeometryKey(relabelled, undefined, members, edges)).not.toBe(before);
  });

  it("changes when a family offset moves a person in the family's rows", () => {
    const { nodes, edges } = pedigree(4);
    const before = connectorGeometryKey(nodes, new Map(), members, edges);
    const shifted = connectorGeometryKey(nodes, new Map([["g1p1", 25]]), members, edges);
    expect(shifted).not.toBe(before);
  });

  it("stays the same when the edge array is rebuilt with equal edges", () => {
    const { nodes, edges } = pedigree(4);
    const before = connectorGeometryKey(nodes, undefined, members, edges);
    const rebuilt = edges.map((e) => ({ ...e }));
    expect(connectorGeometryKey(nodes, undefined, members, rebuilt)).toBe(before);
  });

  it("changes when an edge in the pedigree changes type", () => {
    const { nodes, edges } = pedigree(4);
    const before = connectorGeometryKey(nodes, undefined, members, edges);
    const changed = edges.map((e) => (e.id === "couple-0-0" ? { ...e, type: "divorced" as const } : e));
    expect(connectorGeometryKey(nodes, undefined, members, changed)).not.toBe(before);
  });
});

describe("connector geometry during a drag", () => {
  it("does not recompute an unaffected family when another family's person moves", () => {
    const spy = vi.mocked(crossingCoordinates.computeVerticalCrossingYCoordinates);
    const canvas = pedigree(4);
    const view = render(<ReadOnlyCanvas canvas={canvas} />);
    // Family of row 0 couple 0 has children in row 1. Their x values are unique to row 0 and row 1.
    const familyXs = new Set([120, 230, 243, 353]);
    spy.mockClear();

    view.rerender(<ReadOnlyCanvas canvas={moveNode(canvas, "g3p0", 30)} />);

    const calledForFamily = spy.mock.calls.filter(([x]) => familyXs.has(x));
    expect(calledForFamily).toEqual([]);
    view.unmount();
  });

  it("does not recompute an unaffected family when the label map is rebuilt with the same labels", () => {
    const spy = vi.mocked(crossingCoordinates.computeVerticalCrossingYCoordinates);
    const canvas = pedigree(4);
    const view = render(<ReadOnlyCanvas canvas={canvas} autoLabels={new Map([["g0p0", "I-1"]])} />);
    const familyXs = new Set([120, 230, 243, 353]);
    spy.mockClear();

    view.rerender(<ReadOnlyCanvas canvas={moveNode(canvas, "g3p0", 30)} autoLabels={new Map([["g0p0", "I-1"]])} />);

    expect(spy.mock.calls.filter(([x]) => familyXs.has(x))).toEqual([]);
    view.unmount();
  });

  it("still recomputes a family whose own person moved", () => {
    const spy = vi.mocked(crossingCoordinates.computeVerticalCrossingYCoordinates);
    const canvas = pedigree(4);
    const view = render(<ReadOnlyCanvas canvas={canvas} />);
    const familyXs = new Set([120, 230, 243, 353]);
    spy.mockClear();

    view.rerender(<ReadOnlyCanvas canvas={moveNode(canvas, "g1p2", 30)} />);

    expect(spy.mock.calls.some(([x]) => familyXs.has(x))).toBe(true);
    view.unmount();
  });
});

// Small seeded generator so the random moves are the same on every run.
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("incremental render output", () => {
  it("matches a fresh render after each of 20 seeded moves", () => {
    const random = seededRandom(20261204);
    let canvas = pedigree(4);
    const view = render(<ReadOnlyCanvas canvas={canvas} />);
    const ids = canvas.nodes.map((n) => n.id);
    for (let step = 0; step < 20; step++) {
      const id = ids[Math.floor(random() * ids.length)]!;
      const dx = Math.round((random() - 0.5) * 200);
      const dy = Math.round((random() - 0.5) * 2) * ROW_GAP;
      canvas = moveNode(canvas, id, dx, dy);
      view.rerender(<ReadOnlyCanvas canvas={canvas} />);
      const fresh = render(<ReadOnlyCanvas canvas={canvas} />);
      expect(view.container.innerHTML, `after step ${step}: move ${id} by ${dx},${dy}`).toBe(fresh.container.innerHTML);
      fresh.unmount();
    }
    view.unmount();
  }, 30_000);
});
