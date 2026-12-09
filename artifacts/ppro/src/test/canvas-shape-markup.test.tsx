import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { NodeOutline } from "@/features/pedigree-editor/canvas/NodeOutline";
import { nodeLook } from "@/features/pedigree-editor/canvas/node-look";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { AnnotationShape } from "@/features/pedigree-editor/canvas/AnnotationShape";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/canvas/config";
import { CanvasConfigContext } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { CanvasData, PedigreeAnnotation, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

// Snapshots the SVG markup, so any change to what is drawn shows up in review.
function markup(el: ReactElement): string {
  return renderToStaticMarkup(<svg>{el}</svg>);
}

function person(id: string, type: PedigreeNode["type"], over: Partial<PedigreeNode> = {}): PedigreeNode {
  return { id, type, affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0, ...over };
}

function edge(id: string, type: PedigreeEdge["type"], sourceId: string, targetId: string): PedigreeEdge {
  return { id, type, sourceId, targetId };
}

const SHADINGS = [
  "none", "solid", "striped", "cross-hatched", "dots",
  "left-half", "right-half", "top-half", "bottom-half", "quadrant", "q1,q4",
];
const TYPES: PedigreeNode["type"][] = ["male", "female", "unknown", "pregnancy", "sab"];

describe("NodeOutline markup", () => {
  it.each(TYPES.flatMap((t) => SHADINGS.map((s) => [t, s] as const)))("draws a %s with shading %s", (type, shading) => {
    const node = person("n", type, { shading, color: "#123456", colorQ1: "#aa0000", colorQ3: "#00aa00" });
    const look = nodeLook({ node, selected: false, isLinkSource: false, invalid: false, config: DEFAULT_CANVAS_CONFIG });
    expect(markup(<NodeOutline node={node} look={look} />)).toMatchSnapshot();
  });

  it("draws the selected, invalid and diff-marked states", () => {
    const node = person("n", "female", { affected: true, carrier: true, insideText: "3", color: "#ff0000", color2: "#0000ff" });
    const states = [
      { selected: true, isLinkSource: false, invalid: false, diffStatus: null },
      { selected: false, isLinkSource: true, invalid: false, diffStatus: null },
      { selected: false, isLinkSource: false, invalid: true, diffStatus: null },
      { selected: false, isLinkSource: false, invalid: false, diffStatus: "deleted" as const },
      { selected: false, isLinkSource: false, invalid: false, diffStatus: "modified" as const },
    ];
    for (const s of states) {
      const look = nodeLook({ node, ...s, config: DEFAULT_CANVAS_CONFIG });
      expect(markup(<NodeOutline node={node} look={look} />)).toMatchSnapshot(JSON.stringify(s));
    }
  });

  it("draws a pregnancy with a P mark, and without one once it has inside text", () => {
    const bare = person("p", "pregnancy");
    const labelled = person("p", "pregnancy", { insideText: "2" });
    const look = nodeLook({ node: bare, selected: false, isLinkSource: false, invalid: false, config: DEFAULT_CANVAS_CONFIG });
    expect(markup(<NodeOutline node={bare} look={look} />)).toMatchSnapshot("bare");
    expect(markup(<NodeOutline node={labelled} look={look} />)).toMatchSnapshot("labelled");
  });

  it("draws a stillbirth at the smaller size and an unknown-phenotype mark row", () => {
    const node = person("s", "male", { stillbirth: true, phenotypeStatus: "unknown", shading: "solid" });
    const look = nodeLook({ node, selected: false, isLinkSource: false, invalid: false, config: DEFAULT_CANVAS_CONFIG });
    expect(markup(<NodeOutline node={node} look={look} />)).toMatchSnapshot();
  });
});

describe("EdgeLine markup", () => {
  const EDGE_TYPES: PedigreeEdge["type"][] = ["couple", "consanguinity", "divorced", "separated", "parent-child"];
  const flat = [person("a", "male", { x: 0 }), person("b", "female", { x: 300 })];

  it.each(EDGE_TYPES.flatMap((t) => [false, true].map((inv) => [t, inv] as const)))(
    "draws a %s edge (invalid %s) between two people",
    (type, invalid) => {
      const el = <EdgeLine edge={edge("e", type, "a", "b")} nodes={flat} invalid={invalid} geometryKey="k" />;
      expect(markup(el)).toMatchSnapshot();
    },
  );

  it.each(EDGE_TYPES)("draws a %s edge from right to left, with render offsets", (type) => {
    const offsets = new Map([["a", 12], ["b", -6]]);
    const el = (
      <EdgeLine edge={edge("e", type, "b", "a")} nodes={flat} invalid={false} renderOffsets={offsets} geometryKey="k" />
    );
    expect(markup(el)).toMatchSnapshot();
  });

  it.each(EDGE_TYPES)("draws a %s edge as a loop when another person sits between them", (type) => {
    const row = [person("a", "male", { x: 0 }), person("m", "female", { x: 150 }), person("b", "female", { x: 300 })];
    const el = <EdgeLine edge={edge("e", type, "a", "b")} nodes={row} invalid={false} geometryKey="k" />;
    expect(markup(el)).toMatchSnapshot();
  });

  it("draws nothing when an end of the edge is missing", () => {
    const el = <EdgeLine edge={edge("e", "couple", "a", "gone")} nodes={flat} invalid={false} geometryKey="k" />;
    expect(markup(el)).toBe("<svg></svg>");
  });
});

describe("AnnotationShape markup", () => {
  const ann = (over: Partial<PedigreeAnnotation> = {}): PedigreeAnnotation => ({
    id: "a1", nodeId: "n1", text: "Note", color: "#222222", fontSize: 11, position: "above", ...over,
  });
  const base = { nodeX: 100, nodeY: 100, onClick: () => {}, onDragStart: () => {} };

  it.each(["above", "below", "left", "right"] as const)("places a %s annotation, selected or not", (position) => {
    for (const isSelected of [false, true]) {
      const el = <AnnotationShape {...base} ann={ann({ position })} isSelected={isSelected} />;
      expect(markup(el)).toMatchSnapshot(`${position} selected=${isSelected}`);
    }
  });

  it("uses the stack index and the label height below the person", () => {
    const el = <AnnotationShape {...base} ann={ann({ position: "below" })} isSelected={false} stackIndex={2} labelBelowHeight={25} />;
    expect(markup(el)).toMatchSnapshot();
  });

  it("draws a free annotation centred on its own offset, with a snap preview", () => {
    const el = (
      <AnnotationShape
        {...base}
        ann={ann({ nodeId: "", offsetX: 4, offsetY: -3 })}
        isSelected
        snapPreview={{ dx: 10, dy: 20 }}
      />
    );
    expect(markup(el)).toMatchSnapshot();
  });

  it("applies bold, italic and uppercase, and draws nothing when hidden", () => {
    const styled = <AnnotationShape {...base} ann={ann({ bold: true, italic: true, uppercase: true, text: "carrier" })} isSelected={false} />;
    expect(markup(styled)).toMatchSnapshot();
    const hidden = <AnnotationShape {...base} ann={ann({ hidden: true })} isSelected={false} />;
    expect(markup(hidden)).toBe("<svg></svg>");
  });
});

describe("ReadOnlyCanvas markup", () => {
  const canvas: CanvasData = {
    nodes: [
      person("m1", "male", { x: 100, y: 100, label: "Ann", age: "40", shading: "solid", affected: true }),
      person("f1", "female", { x: 300, y: 100, label: "Beth", age: "38" }),
      person("c1", "male", { x: 200, y: 260, label: "Carl", shading: "left-half", color: "#ff0000", color2: "#00ff00" }),
      person("c2", "female", { x: 400, y: 260, label: "Dana", condition: "asthma" }),
    ],
    edges: [
      edge("e1", "couple", "m1", "f1"),
      edge("e2", "parent-child", "m1", "c1"),
      edge("e3", "parent-child", "f1", "c1"),
      edge("e4", "divorced", "f1", "c2"),
    ],
    annotations: [
      { id: "an1", nodeId: "m1", text: "A", color: "#111111", fontSize: 10, position: "above" },
      { id: "an2", nodeId: "c1", text: "carrier", color: "#333333", fontSize: 9, position: "below", bold: true, uppercase: true },
      { id: "an3", nodeId: "", text: "Note", color: "#444444", fontSize: 12, position: "above", x: 250, y: 40, italic: true },
      { id: "an4", nodeId: "c2", text: "hidden", color: "#555555", fontSize: 9, position: "right", hidden: true },
    ],
  };
  const labels = new Map([["c1", "III-1"]]);

  it.each(["lines", "dots", "crosses"] as const)("draws the canvas with grid style %s", (gridStyle) => {
    const el = (
      <CanvasConfigContext.Provider value={{ config: { ...DEFAULT_CANVAS_CONFIG, gridStyle }, updateConfig: () => {} }}>
        <ReadOnlyCanvas canvas={canvas} showGrid showAutoLabels autoLabels={labels} />
      </CanvasConfigContext.Provider>
    );
    expect(renderToStaticMarkup(el)).toMatchSnapshot();
  });

  it("draws an empty canvas with the default view box", () => {
    expect(renderToStaticMarkup(<ReadOnlyCanvas canvas={{ nodes: [], edges: [], annotations: [] }} />)).toMatchSnapshot();
  });
});
