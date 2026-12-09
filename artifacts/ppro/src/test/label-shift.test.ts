import { describe, expect, it } from "vitest";
import { LEG_CLEARANCE, labelShiftMap, labelShiftX } from "@/features/pedigree-editor/canvas/label-shift";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const base = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number, label = id, type: PedigreeNode["type"] = "male"): PedigreeNode =>
  ({ id, x, y, type, ...base, label });
const edge = (id: string, type: PedigreeEdge["type"], sourceId: string, targetId: string): PedigreeEdge =>
  ({ id, type, sourceId, targetId });

describe("labelShiftX", () => {
  const halfWidth = 10;

  it("stays centred when no line leaves the person's bottom", () => {
    expect(labelShiftX({ centreX: 100, halfWidth, ownLegs: [], others: [], otherLegs: [] })).toBe(0);
  });

  it("moves right, clear of the leg by the clearance, when the right side is free", () => {
    const dx = labelShiftX({ centreX: 100, halfWidth, ownLegs: [100], others: [], otherLegs: [] });
    // The label's left edge sits LEG_CLEARANCE to the right of the leg.
    expect(100 + dx - halfWidth).toBeCloseTo(100 + LEG_CLEARANCE, 6);
    expect(dx).toBeGreaterThan(0);
  });

  it("moves left when a neighbouring label blocks the right side", () => {
    // A neighbour's label sits right of the leg, so the right side is taken.
    const dx = labelShiftX({ centreX: 100, halfWidth, ownLegs: [100], others: [{ centre: 118, halfWidth: 10 }], otherLegs: [] });
    expect(dx).toBeLessThan(0);
    // The label's right edge sits LEG_CLEARANCE to the left of the leg.
    expect(100 + dx + halfWidth).toBeCloseTo(100 - LEG_CLEARANCE, 6);
  });

  it("clears both strokes of a consanguinity double line", () => {
    const dx = labelShiftX({ centreX: 100, halfWidth, ownLegs: [98.25, 101.75], others: [], otherLegs: [] });
    expect(100 + dx - halfWidth).toBeCloseTo(101.75 + LEG_CLEARANCE, 6);
  });
});

describe("labelShiftMap", () => {
  it("moves both partners' labels out of a consanguinity loop's legs, and leaves the person between them centred", () => {
    const nodes = [person("a", 100, 120), person("g", 200, 120, "g", "female"), person("b", 300, 120, "b", "female")];
    const shifts = labelShiftMap(nodes, [edge("ab", "consanguinity", "a", "b")], {});
    expect(shifts.get("a")).toBeGreaterThan(0);
    expect(shifts.get("b")).toBeGreaterThan(0);
    expect(shifts.has("g")).toBe(false);
  });

  it("leaves a person with no line below them centred", () => {
    const nodes = [person("a", 100, 120), person("c", 400, 120)];
    expect(labelShiftMap(nodes, [], {}).size).toBe(0);
  });

  it("moves a single parent's label off the drop that leaves their bottom", () => {
    const nodes = [person("p", 100, 120), person("k", 100, 260)];
    const shifts = labelShiftMap(nodes, [edge("pk", "parent-child", "p", "k")], {});
    expect(shifts.get("p")).toBeGreaterThan(0);
    expect(shifts.has("k")).toBe(false);
  });
});
