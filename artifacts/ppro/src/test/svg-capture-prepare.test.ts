import { describe, it, expect, afterEach } from "vitest";
import { computeExportViewBox, prepareSvgForExport } from "@/lib/exporters/svg-export-clone";
import type { ExportNode } from "@/lib/exporters/types";

const SVG_NS = "http://www.w3.org/2000/svg";

const exportNode = (over: Partial<ExportNode>): ExportNode => ({
  id: "n", type: "male", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0, ...over,
} as ExportNode);

// A canvas with the editor's own chrome: lasso and selection rectangles, a grid, a background, a generation rail,
// dashed helper lines and hover-cursor attributes. Export must strip all of it.
const CANVAS_MARKUP = `
  <rect data-canvas-background="true" x="0" y="0" width="800" height="600" fill="#fff"/>
  <rect data-grid-rect="true" x="0" y="0" width="40" height="40"/>
  <rect fill="url(#grid-pattern)" x="0" y="0" width="40" height="40"/>
  <rect lasso="1" x="0" y="0" width="5" height="5"/>
  <rect data-lasso="true" x="0" y="0" width="5" height="5"/>
  <rect x="1" y="1" width="10" height="10" stroke-dasharray="8, 4"/>
  <rect x="2" y="2" width="10" height="10" stroke-dasharray="4 3"/>
  <rect x="3" y="3" width="10" height="10" fill="var(--card)" stroke="hsl(10 50% 50%)" cursor="grab"/>
  <g data-generation-rail="true"><rect x="0" y="0" width="3" height="300"/><line x1="0" y1="0" x2="0" y2="300"/></g>
  <circle cx="5" cy="5" r="3" opacity="0.5"/>
  <circle cx="6" cy="6" r="3" opacity="1"/>
  <line x1="0" y1="0" x2="50" y2="0" stroke-dasharray="8 5"/>
  <line x1="0" y1="10" x2="50" y2="10" stroke-dasharray="4, 4"/>
  <line x1="0" y1="20" x2="50" y2="20" stroke-dasharray="2 2"/>
  <text x="10" y="30" style="font-family: 'JetBrains Mono', monospace; font-size: 9px;">Ann</text>
  <path d="M 0 0 L 9 9" onmousemove="x()" cursor="grab"/>
`;

function buildCanvasSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
  svg.setAttribute("data-canvas-svg", "true");
  svg.innerHTML = CANVAS_MARKUP;
  document.body.appendChild(svg);
  return svg;
}

// Stubs the SVG bounding-box measure, which jsdom does not provide.
function stubBBox(box: { x: number; y: number; width: number; height: number } | (() => never)) {
  const value = typeof box === "function" ? box : () => box;
  Object.defineProperty(SVGElement.prototype, "getBBox", { value, configurable: true });
}

afterEach(() => {
  delete (SVGElement.prototype as { getBBox?: unknown }).getBBox;
  document.body.innerHTML = "";
});

describe("computeExportViewBox", () => {
  it("uses the default 800 by 500 frame when there are no people", () => {
    expect(computeExportViewBox([])).toEqual({ x: 0, y: 0, w: 800, h: 500 });
  });

  it("expands a single bare person to the minimum 600 by 400 frame", () => {
    expect(computeExportViewBox([exportNode({})])).toEqual({ x: -300, y: -200, w: 600, h: 400 });
  });

  it.each([
    ["a long label", { label: "A very long family name", x: 0, y: 0 }],
    ["an age and a condition", { age: "40", condition: "asthma", x: 0, y: 0 }],
    ["a date of birth only", { dob: "1980", x: 0, y: 0 }],
    ["proband status", { proband: true, x: 0, y: 0 }],
    ["two spread-out people", [{ x: -500, y: 0 }, { x: 500, y: 300 }]],
  ])("sizes the frame for %s", (_name, input) => {
    const nodes = Array.isArray(input) ? input.map((p) => exportNode(p)) : [exportNode(input)];
    expect(computeExportViewBox(nodes)).toMatchSnapshot();
  });
});

describe("prepareSvgForExport", () => {
  it("strips editor chrome and sets a padded view box from the measured bounds", () => {
    stubBBox({ x: 10, y: 20, width: 200, height: 100 });
    const svg = buildCanvasSvg();
    const { clone, vb } = prepareSvgForExport(svg, [exportNode({ x: 10, y: 20 })]);
    expect(vb).toEqual({ x: -6, y: 4, w: 232, h: 132 });
    expect(clone.outerHTML).toMatchSnapshot();
  });

  it("leaves the background off when a transparent export is asked for", () => {
    stubBBox({ x: 0, y: 0, width: 100, height: 100 });
    const { clone } = prepareSvgForExport(buildCanvasSvg(), [exportNode({})], { transparentBg: true });
    expect(clone.querySelector('rect[fill="#FFFFFF"]')).toBeNull();
  });

  it("falls back to the computed frame when the measured box is too small", () => {
    stubBBox({ x: 0, y: 0, width: 5, height: 5 });
    const nodes = [exportNode({ x: 0, y: 0 })];
    const { vb } = prepareSvgForExport(buildCanvasSvg(), nodes);
    expect(vb).toEqual(computeExportViewBox(nodes));
  });

  it("falls back to the computed frame when measuring throws", () => {
    stubBBox(() => { throw new Error("not rendered"); });
    const nodes = [exportNode({ x: 0, y: 0 })];
    const { vb } = prepareSvgForExport(buildCanvasSvg(), nodes);
    expect(vb).toEqual(computeExportViewBox(nodes));
  });

  it("removes the rails when there are people, and every rail when there are none", () => {
    stubBBox({ x: 0, y: 0, width: 100, height: 100 });
    const withPeople = prepareSvgForExport(buildCanvasSvg(), [exportNode({ x: 1 })]).clone;
    expect(withPeople.querySelector('g[data-generation-rail="true"]')).not.toBeNull();
    expect(withPeople.querySelector('g[data-generation-rail="true"] rect')).toBeNull();
    expect(withPeople.querySelector('g[data-generation-rail="true"] line')).toBeNull();

    document.body.innerHTML = "";
    const empty = prepareSvgForExport(buildCanvasSvg(), []).clone;
    expect(empty.querySelector('g[data-generation-rail="true"]')).toBeNull();
  });

  it("returns a clone, so the on-screen canvas keeps its chrome", () => {
    stubBBox({ x: 0, y: 0, width: 100, height: 100 });
    const svg = buildCanvasSvg();
    prepareSvgForExport(svg, [exportNode({})]);
    expect(svg.querySelector('rect[data-grid-rect="true"]')).not.toBeNull();
  });
});
