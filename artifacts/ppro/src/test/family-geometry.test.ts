import { describe, expect, it } from "vitest";
import { familyDropPaths, type FamilyDropInput } from "@/features/pedigree-editor/canvas/family-geometry";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const base = { affected: false, carrier: false, deceased: false, proband: false, label: "", age: "" };
const person = (id: string, x: number, y: number): PedigreeNode => ({ id, x, y, type: "male", ...base });
const S = DEFAULT_CANVAS_CONFIG.nodeSize;

function family(nodes: PedigreeNode[], edges: PedigreeEdge[], parentIds: string[], childIds: string[]): FamilyDropInput {
  return {
    parentIds, childIds, nodes, edges, edgeType: "couple", annotations: [], showAutoLabels: false, config: DEFAULT_CANVAS_CONFIG,
  };
}

describe("familyDropPaths", () => {
  it("returns null when the family has no children to draw", () => {
    const nodes = [person("a", 100, 120)];
    expect(familyDropPaths(family(nodes, [], ["a"], []))).toBeNull();
  });

  it("draws a single child straight below its only parent as one drop from the parent's symbol", () => {
    const nodes = [person("a", 100, 120), person("k", 100, 260)];
    const paths = familyDropPaths(family(nodes, [], ["a"], ["k"]));
    expect(paths).toHaveLength(1);
    // The drop starts at the bottom of the parent's symbol.
    expect(paths![0]).toMatch(new RegExp(`^M 100 ${120 + S / 2}\\b`));
  });

  it("starts a two-parent family with no couple line below the parents' symbols", () => {
    const nodes = [person("a", 100, 120), person("b", 300, 120), person("k", 200, 260)];
    const paths = familyDropPaths(family(nodes, [], ["a", "b"], ["k"]));
    const startY = Number(paths![0]!.match(/^M [\d.-]+ ([\d.-]+)/)![1]);
    expect(startY).toBeGreaterThan(120 + S / 2);
  });
});
