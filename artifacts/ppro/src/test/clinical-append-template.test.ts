import { describe, expect, it } from "vitest";
import { shiftTemplateBesideCanvas } from "@/features/pedigree-editor/toolbar/groups/clinical/append-template";
import { buildTemplate } from "@/features/pedigree-editor/utils/templates";

const GAP = 150;

function leftmostX(nodes: { x: number }[]): number {
  return Math.min(...nodes.map((n) => n.x));
}

describe("shiftTemplateBesideCanvas", () => {
  it("places the template's left edge one gap past the right-most canvas node", () => {
    const template = buildTemplate("nuclear");
    const shifted = shiftTemplateBesideCanvas([{ x: 200 }, { x: 640 }, { x: 300 }], template);
    expect(leftmostX(shifted.nodes)).toBe(640 + GAP);
  });

  it("starts the template one gap from the origin when the canvas is empty", () => {
    const template = buildTemplate("nuclear");
    const shifted = shiftTemplateBesideCanvas([], template);
    expect(leftmostX(shifted.nodes)).toBe(GAP);
  });

  it("keeps the template's edges and annotations exactly as they were", () => {
    const template = buildTemplate("nuclear");
    const shifted = shiftTemplateBesideCanvas([{ x: 500 }], template);
    expect(shifted.edges).toEqual(template.edges);
    expect(shifted.annotations).toEqual(template.annotations);
  });

  it("does not change the template it was given", () => {
    const template = buildTemplate("nuclear");
    const originalXs = template.nodes.map((n) => n.x);
    shiftTemplateBesideCanvas([{ x: 500 }], template);
    expect(template.nodes.map((n) => n.x)).toEqual(originalXs);
  });
});
