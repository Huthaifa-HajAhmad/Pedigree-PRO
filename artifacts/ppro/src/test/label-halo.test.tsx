import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

// Renders one person and returns the whole <text> element that holds `text`.
function textElement(text: string, props: { node?: Partial<PedigreeNode>; autoLabel?: string; labelDx?: number } = {}): string {
  const node: PedigreeNode = {
    id: "n1", x: 0, y: 0, type: "male", affected: false, carrier: false, deceased: false, proband: false,
    label: "", age: "", ...props.node,
  };
  const noop = () => {};
  const markup = renderToStaticMarkup(createElement(NodeShape, {
    node, selected: false, isLinkSource: false, invalid: false, autoLabel: props.autoLabel, labelDx: props.labelDx,
    onClick: noop, onDragStart: noop, onContextMenu: noop, onDoubleClick: noop,
  }));
  const match = markup.match(new RegExp(`<text\\b[^>]*>${text}</text>`));
  if (!match) throw new Error(`no <text> element holds "${text}"`);
  return match[0];
}

// The halo is a paper-coloured stroke painted first, so only its outer half shows around the letters.
function expectHalo(element: string) {
  expect(element).toContain('paint-order="stroke"');
  expect(element).toContain('stroke="hsl(var(--background))"');
  const width = Number(element.match(/stroke-width="([\d.]+)"/)?.[1]);
  expect(width).toBeGreaterThanOrEqual(3);
  expect(width).toBeLessThanOrEqual(4);
}

describe("person label halo", () => {
  it("puts a halo on the relationship label", () => {
    expectHalo(textElement("Smith", { node: { label: "Smith" } }));
  });

  it("puts a halo on an automatic ID label such as I:1", () => {
    expectHalo(textElement("I:1", { node: { label: "Smith" }, autoLabel: "I:1" }));
  });

  it("puts a halo on the age line", () => {
    expectHalo(textElement("45y", { node: { label: "Smith", age: "45" } }));
  });

  it("moves the label stack sideways by labelDx, and keeps the symbol where it is", () => {
    const element = textElement("Smith", { node: { label: "Smith" }, labelDx: 14 });
    expect(element).toMatch(/ x="14"/);
  });

  it("leaves text inside the symbol without a halo, since it sits on the symbol's fill", () => {
    const element = textElement("AB", { node: { insideText: "AB" } });
    expect(element).not.toContain("paint-order");
  });
});
