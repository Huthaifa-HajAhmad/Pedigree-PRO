import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { exportPPTX } from "@/lib/exporters/pptxExporter";
import type { ExportCanvas } from "@/lib/exporters/types";

// Records every shape and text box the PowerPoint export draws, in drawing order.
const { calls } = vi.hoisted(() => ({ calls: [] as Array<[string, string, unknown]> }));
vi.mock("pptxgenjs", () => ({
  default: class {
    ShapeType = { rect: "rect", ellipse: "ellipse", diamond: "diamond", triangle: "triangle", line: "line", custGeom: "custGeom" };
    layout = "";
    author = "";
    company = "";
    subject = "";
    title = "";
    addSlide() {
      return {
        background: {},
        addShape(shape: string, options: unknown) {
          calls.push(["shape", shape, options]);
        },
        addText(text: unknown, options: unknown) {
          calls.push(["text", JSON.stringify(text), options]);
        },
      };
    }
    async write() {
      return new Blob();
    }
  },
}));
vi.mock("@/lib/exporters/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
  triggerDownload: vi.fn(),
}));

beforeEach(() => {
  calls.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-04T12:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

// Covers every symbol, label part, couple edge, loop, family drop, legend entry and annotation position.
const fixture: ExportCanvas = {
  nodes: [
    { id: "a", type: "male", affected: true, proband: true, carrier: false, deceased: false, label: "I-1", age: "45", condition: "Asthma",
      genotype: "BRCA1 +/-", genotype2: "c.68_69del", additionalGenotypes: ["x"], shading: "left-half", color2: "#22AA33", colorQ1: "#111111", colorQ2: "#222222",
      x: 100, y: 120 },
    { id: "g", type: "female", affected: false, carrier: true, deceased: false, proband: false, adopted: true, insideText: "2", label: "II-2", age: "12m",
      x: 300, y: 120 },
    { id: "b", type: "male", affected: false, carrier: false, deceased: true, proband: false, phenotypeStatus: "unknown", label: "Bo", age: "",
      dob: "1950-01-01", shading: "striped", x: 500, y: 120 },
    { id: "c", type: "female", affected: false, carrier: false, deceased: true, proband: false, stillbirth: true, label: "", age: "",
      x: 700, y: 120 },
    { id: "d", type: "unknown", affected: true, shading: "dots", condition: "Cystic", carrier: false, deceased: false, proband: false, label: "D", age: "3y",
      x: 900, y: 120 },
    { id: "k1", type: "female", affected: false, carrier: false, deceased: false, proband: false, label: "III-1", age: "", x: 200, y: 240 },
    { id: "k2", type: "sab", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 400, y: 240 },
    { id: "k3", type: "pregnancy", affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 600, y: 240 },
  ],
  edges: [
    { id: "e1", type: "couple", sourceId: "a", targetId: "g" },
    { id: "e2", type: "consanguinity", sourceId: "a", targetId: "d" },
    { id: "e3", type: "divorced", sourceId: "b", targetId: "c" },
    { id: "e4", type: "separated", sourceId: "g", targetId: "b" },
    { id: "p1", type: "parent-child", sourceId: "a", targetId: "k1" },
    { id: "p2", type: "parent-child", sourceId: "g", targetId: "k1" },
    { id: "p3", type: "parent-child", sourceId: "a", targetId: "k2" },
    { id: "p4", type: "parent-child", sourceId: "g", targetId: "k2" },
    { id: "p5", type: "parent-child", sourceId: "b", targetId: "k3" },
    { id: "p6", type: "parent-child", sourceId: "c", targetId: "k3" },
  ],
  annotations: [
    { nodeId: "a", text: "Index case", color: "#ff0000", fontSize: 12, position: "above" },
    { nodeId: "g", text: "left note", color: "", fontSize: 0, position: "left" },
    { nodeId: "b", text: "right note", color: "#00ff00", fontSize: 10, position: "right" },
    { nodeId: "c", text: "below note", color: "#123456", fontSize: 8, position: "below" },
    { nodeId: "", text: "free floating", color: "#000000", fontSize: 10, position: "above" },
    { nodeId: "k1", text: "   ", color: "#000000", fontSize: 10, position: "below" },
  ],
};

it("draws the same PowerPoint shapes and text boxes for the fixture pedigree", async () => {
  await exportPPTX({ title: "Golden Family" }, fixture);
  expect(calls).toMatchSnapshot();
});

it("draws the same PowerPoint output for a pedigree with a single person", async () => {
  await exportPPTX({ title: "Single" }, { nodes: [fixture.nodes[0]!], edges: [] });
  expect(calls).toMatchSnapshot();
});
