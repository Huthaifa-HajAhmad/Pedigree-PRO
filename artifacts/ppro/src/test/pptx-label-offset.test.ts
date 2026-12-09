import { beforeEach, expect, it, vi } from "vitest";
import { exportPPTX } from "@/lib/exporters/pptxExporter";
import type { ExportCanvas, ExportEdge, ExportNode } from "@/lib/exporters/types";
import { computeFamilyOffsets } from "@/features/pedigree-editor/canvas/family-offsets";
import { familyGroups } from "@/features/pedigree-editor/canvas/family-groups";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";

type Shape = { shape: string; options: { x?: number; y?: number; w?: number; h?: number } };
type Text = { runs: Array<{ text: string }> | string; options: { x?: number; w?: number } };
const { shapes, texts } = vi.hoisted(() => ({ shapes: [] as Shape[], texts: [] as Text[] }));
vi.mock("pptxgenjs", () => ({
  default: class {
    ShapeType = { rect: "rect", ellipse: "ellipse", diamond: "diamond", triangle: "triangle", line: "line", custGeom: "custGeom" };
    addSlide() {
      return {
        background: {},
        addShape(shape: string, options: Shape["options"]) {
          shapes.push({ shape, options });
        },
        addText(runs: Text["runs"], options: Text["options"]) {
          texts.push({ runs, options });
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
  shapes.length = 0;
  texts.length = 0;
});

const person = (id: string, x: number, y: number, type: ExportNode["type"] = "male"): ExportNode => ({
  id, type, affected: false, carrier: false, deceased: false, proband: false, label: id, age: "", x, y,
});
const edge = (id: string, type: ExportEdge["type"], sourceId: string, targetId: string): ExportEdge => ({ id, type, sourceId, targetId });

// Symbols are the person shapes (rect or ellipse) in the order the people were given.
const symbols = () => shapes.filter((s) => (s.shape === "rect" || s.shape === "ellipse") && (s.options.w ?? 0) >= 0.3);
const centreOf = (s: Shape) => (s.options.x ?? 0) + (s.options.w ?? 0) / 2;
const labelCentre = (id: string) => {
  const box = texts.find((t) => typeof t.runs !== "string" && t.runs.some((r) => r.text === id));
  return (box!.options.x ?? 0) + (box!.options.w ?? 0) / 2;
};

it("moves a partner's label off the consanguinity legs, and leaves the person between them centred", async () => {
  const nodes = [person("a", 100, 120), person("g", 300, 120, "female"), person("b", 500, 120)];
  const canvas: ExportCanvas = { nodes, edges: [edge("ab", "consanguinity", "a", "b")] };
  await exportPPTX({ title: "Label" }, canvas);
  const [a, g] = symbols();
  expect(labelCentre("a") - centreOf(a!)).toBeGreaterThan(0.05);
  expect(labelCentre("g") - centreOf(g!)).toBeCloseTo(0, 9);
});

it("draws a child pushed down by the screen's auto offset exactly as if it were placed there", async () => {
  // The child sits 50 units below the parents: the screen pushes it further down to make room for the drop.
  const parents = [person("a", 100, 120), person("b", 300, 120, "female")];
  const edges = [edge("ab", "couple", "a", "b"), edge("ak", "parent-child", "a", "k"), edge("bk", "parent-child", "b", "k")];
  const childY = 170;
  const withOffset: ExportCanvas = { nodes: [...parents, person("k", 200, childY, "female")], edges };
  // The push the screen applies to the child, worked out with the same labels and metrics the export uses.
  const push = computeFamilyOffsets(familyGroups(edges), { nodes: withOffset.nodes, edges, annotations: [] }, DEFAULT_CANVAS_CONFIG, false, new Map()).get("k");
  expect(push).toBeGreaterThan(0);
  await exportPPTX({ title: "Offset" }, withOffset);
  const offsetShapes = JSON.stringify(shapes);
  const offsetTexts = JSON.stringify(texts);

  shapes.length = 0;
  texts.length = 0;
  const placed: ExportCanvas = {
    nodes: [...parents, person("k", 200, childY + push!, "female")],
    edges,
  };
  await exportPPTX({ title: "Offset" }, placed);
  expect(JSON.stringify(shapes)).toBe(offsetShapes);
  expect(JSON.stringify(texts)).toBe(offsetTexts);
});
