import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

const base: PedigreeNode = {
  id: "n1", x: 40, y: 80, type: "male", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "",
};
const noop = () => {};

function markupOf(node: Partial<PedigreeNode>, props: Partial<Parameters<typeof NodeShape>[0]> = {}): string {
  return renderToStaticMarkup(createElement(NodeShape, {
    node: { ...base, ...node },
    selected: false,
    isLinkSource: false,
    invalid: false,
    onClick: noop,
    onDragStart: noop,
    onContextMenu: noop,
    onDoubleClick: noop,
    ...props,
  }));
}

describe("NodeShape markup", () => {
  it("draws a plain male and a plain female", () => {
    expect(markupOf({ label: "Smith" })).toMatchSnapshot();
    expect(markupOf({ type: "female", label: "Jones" })).toMatchSnapshot();
  });

  it("draws an affected, carrier, proband person with age, condition and genotypes", () => {
    expect(markupOf({
      affected: true, carrier: true, proband: true, label: "A", age: "45", condition: "A long condition name here",
      genotype: "BRCA1 +/-", genotype2: "c.68_69del", additionalGenotypes: ["x"],
    }, { selected: true })).toMatchSnapshot();
  });

  it("draws the other symbol types, with a stillbirth, a deceased person and a not-examined mark", () => {
    expect(markupOf({ type: "unknown", phenotypeStatus: "unknown", label: "U" })).toMatchSnapshot();
    expect(markupOf({ type: "pregnancy", insideText: "P1", label: "P", dob: "1980-01-01" })).toMatchSnapshot();
    expect(markupOf({ type: "sab", label: "" })).toMatchSnapshot();
    expect(markupOf({ stillbirth: true, deceased: true, label: "SB" })).toMatchSnapshot();
    expect(markupOf({ deceased: true, label: "D", age: "3m" })).toMatchSnapshot();
  });

  it("draws the shading styles and their overlays", () => {
    for (const shading of ["solid", "striped", "cross-hatched", "dots", "left-half", "right-half", "top-half", "bottom-half", "quadrant"]) {
      expect(markupOf({ type: "female", affected: true, shading, color: "#112233", color2: "#445566",
        colorQ1: "#100000", colorQ2: "#200000", colorQ3: "#300000", colorQ4: "#400000" })).toMatchSnapshot(shading);
      expect(markupOf({ type: "unknown", shading, colorQ1: "#100000" })).toMatchSnapshot(`${shading} unknown`);
    }
  });

  it("draws the selection, twin, pinned, invalid and diff states", () => {
    expect(markupOf({ pinned: true, label: "Pinned" }, { isTwinCandidate: true })).toMatchSnapshot();
    expect(markupOf({ label: "Bad" }, { invalid: true, isLinkSource: true })).toMatchSnapshot();
    expect(markupOf({ label: "Added" }, { diffStatus: "added" })).toMatchSnapshot();
    expect(markupOf({ label: "Deleted" }, { diffStatus: "deleted" })).toMatchSnapshot();
    expect(markupOf({ label: "Changed" }, { diffStatus: "modified" })).toMatchSnapshot();
  });

  it("places labels with an automatic ID, an offset, a long condition and an offset origin", () => {
    expect(markupOf({ label: "Smith", age: "30", dob: "1990-01-01", condition: "Breast cancer diagnosis at age 40" },
      { autoLabel: "I:1", labelDx: 6, renderOffsetY: 15, hasEdges: false })).toMatchSnapshot();
    expect(markupOf({ dob: "1990-01-01", label: "" })).toMatchSnapshot();
  });
});
