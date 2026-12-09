import { describe, expect, it } from "vitest";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { initialDragPositions, stationaryPositions } from "@/features/pedigree-editor/utils/drag-start";
import { dedupeGuides, snapDragPositions, type DragGeometry } from "@/features/pedigree-editor/utils/drag-snap";
import { computeSnapRows } from "@/features/pedigree-editor/utils/helpers";

// Golden test: pins where a dragged group starts, which people move with it, and where it lands, snapped or not.
// The matrix covers offsets just inside and outside the snap and guide thresholds.

const node = (id: string, x: number, y: number): PedigreeNode =>
  ({ id, type: "male", x, y, affected: false, carrier: false, label: "", age: "" }) as PedigreeNode;
const link = (type: string, sourceId: string, targetId: string): PedigreeEdge =>
  ({ id: `${sourceId}-${targetId}`, type, sourceId, targetId }) as PedigreeEdge;

const FAMILY: CanvasData = {
  nodes: [
    node("gf", 60, 0), node("gm", 180, 0),
    node("mother", 120, 120), node("uncle", 300, 120),
    node("father", 360, 240), node("me", 240, 240), node("sister", 480, 240),
    node("child", 240, 360), node("other", 0, 360),
  ],
  edges: [
    link("couple", "gf", "gm"), link("parent-child", "gf", "mother"), link("parent-child", "gm", "mother"),
    link("parent-child", "gf", "uncle"), link("parent-child", "gm", "uncle"),
    link("couple", "mother", "father"), link("parent-child", "mother", "me"), link("parent-child", "father", "me"),
    link("parent-child", "mother", "sister"), link("parent-child", "father", "sister"),
    link("couple", "me", "other"), link("parent-child", "me", "child"),
  ],
  annotations: [],
};

const GEOMETRIES: Record<string, DragGeometry> = {
  "couple moves with its partner": {
    prev: FAMILY, primaryId: "me", primaryInit: { x: 240, y: 240 }, dx: 0, dy: 0,
    initialPositions: { me: { x: 240, y: 240 }, father: { x: 360, y: 240 } },
    coupleEdges: [link("couple", "father", "me")], targets: {}, initSnap: undefined, snapEnabled: true, snapRows: computeSnapRows(FAMILY.nodes, new Set()),
  },
  "single person, stationary family": {
    prev: FAMILY, primaryId: "sister", primaryInit: { x: 480, y: 240 }, dx: 0, dy: 0,
    initialPositions: { sister: { x: 480, y: 240 } },
    coupleEdges: [], targets: { gf: { x: 60, y: 0 }, mother: { x: 120, y: 120 }, uncle: { x: 300, y: 120 } },
    initSnap: { x: 500, y: 240 }, snapEnabled: true, snapRows: [120, 240, 360],
  },
  "snapping switched off": {
    prev: FAMILY, primaryId: "me", primaryInit: { x: 240, y: 240 }, dx: 0, dy: 0,
    initialPositions: { me: { x: 240, y: 240 } },
    coupleEdges: [link("couple", "me", "other")], targets: { other: { x: 0, y: 360 } }, initSnap: undefined, snapEnabled: false, snapRows: [120, 240, 360],
  },
};

const OFFSETS = [-17, -15.5, 0, 7, 17, 40];

function frameResults() {
  const frames: Record<string, unknown> = {};
  for (const [name, geometry] of Object.entries(GEOMETRIES)) {
    for (const dx of OFFSETS) {
      for (const dy of OFFSETS) {
        frames[`${name} | dx ${dx} | dy ${dy}`] = snapDragPositions({ ...geometry, dx, dy });
      }
    }
  }
  return frames;
}

describe("drag start and snapping: golden positions", () => {
  it("pins which people move with a drag", () => {
    const starts = {
      "ctrl drag moves only the selection": initialDragPositions(FAMILY, new Set(["me"]), true),
      "drag also moves the partner and parents": initialDragPositions(FAMILY, new Set(["me"]), false),
      "drag of two people shares partners": initialDragPositions(FAMILY, new Set(["me", "sister"]), false),
      "drag of the whole family": initialDragPositions(FAMILY, new Set(FAMILY.nodes.map(n => n.id)), false),
      "stationary people": stationaryPositions(FAMILY.nodes, { me: { x: 0, y: 0 } }),
    };
    expect(JSON.stringify({ starts, frames: frameResults() }, null, 1)).toMatchFileSnapshot("./fixtures/drag-golden.json");
  });

  it("pins guide de-duplication", () => {
    const guides = [
      { axis: "x" as const, pos: 100, strength: "snap" as const },
      { axis: "x" as const, pos: 100.5, strength: "near" as const },
      { axis: "y" as const, pos: 100, strength: "near" as const },
      { axis: "x" as const, pos: 140, strength: "near" as const },
    ];
    expect(JSON.stringify(dedupeGuides(guides), null, 1)).toMatchFileSnapshot("./fixtures/drag-guides-golden.json");
  });
});
