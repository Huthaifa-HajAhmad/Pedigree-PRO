import { describe, expect, it } from "vitest";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";

// Golden test: pins what `parseCanvas` returns for saved patient data. It covers empty and broken input, malformed
// values inside otherwise valid files, saves from older app versions, and each settings rule. Plain JSON would hide
// `undefined` and `NaN`, so the serializer writes them out explicitly.

const OLD_FORMAT_NODES = JSON.stringify({
  nodes: [{ id: "a", type: "male", x: 100, y: 120 }, { id: "b" }],
  edges: [{ id: "e1", sourceId: "a", targetId: "b" }],
});

const MALFORMED_NODE_VALUES = JSON.stringify({
  nodes: [{
    id: 7, type: "", affected: "yes", carrier: 0, deceased: null, proband: 1, adopted: "false", pinned: "true",
    label: null, age: 40, x: "abc", y: null, affectedLevel: "2", dob: null, color: 3,
    additionalGenotypes: "not-a-list",
  }],
  edges: [{ id: null, type: "", sourceId: 1, targetId: null, twinGroup: 2, twinType: "identical", inverted: "true" }],
  annotations: [{ id: "ann", nodeId: "a", text: null, fontSize: "big", position: "", offsetX: "3", hidden: "no", x: 5 }],
});

const NODE_IS_NULL = JSON.stringify({ nodes: [{ id: "a", x: 1, y: 1 }, null] });

const SETTINGS_VALID = JSON.stringify({
  nodes: [],
  settings: {
    themeId: 12,
    config: {
      nodeSize: 60, nodeGap: 150, gridStyle: "dots", annDefaultPos: "left", showGenotypes: true,
      edgeColor: "#123456", nodeSize2: 9, genGrid: "wide",
      documentBounds: { maxX: 1200, maxY: 900 },
    },
    risk: { carrierFrequency: 0.01, penetrance: 0.8 },
  },
});

const SETTINGS_INVALID = JSON.stringify({
  nodes: [],
  settings: {
    config: { nodeGap: null, gridStyle: "triangle", annDefaultPos: "middle", devMode: "yes" },
    risk: { carrierFrequency: 5, penetrance: 0 },
  },
});

const SETTINGS_BOUNDS_PARTIAL = JSON.stringify({
  nodes: [],
  settings: { config: { documentBounds: { maxX: 1200 } } },
});

const CASES: Record<string, string | null | undefined> = {
  "null input": null,
  "undefined input": undefined,
  "empty string": "",
  "invalid JSON": "{not json",
  "JSON null": "null",
  "object without nodes": "{}",
  "nodes is null": '{"nodes":null}',
  "empty canvas": '{"nodes":[],"edges":[],"annotations":[]}',
  "old format save": OLD_FORMAT_NODES,
  "malformed node values": MALFORMED_NODE_VALUES,
  "null entry inside nodes": NODE_IS_NULL,
  "settings with valid values": SETTINGS_VALID,
  "settings with invalid values": SETTINGS_INVALID,
  "documentBounds missing maxY": SETTINGS_BOUNDS_PARTIAL,
};

function describeValue(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v === undefined) return "<undefined>";
    if (typeof v === "number" && !Number.isFinite(v)) return `<${String(v)}>`;
    return v;
  }, 1);
}

describe("parseCanvas: golden output for saved canvases", () => {
  it("pins the parsed canvas for every input kind", () => {
    const parsed = Object.fromEntries(Object.entries(CASES).map(([name, raw]) => [name, parseCanvas(raw)]));
    expect(describeValue(parsed)).toMatchFileSnapshot("./fixtures/canvas-parse-golden.json");
  });
});
