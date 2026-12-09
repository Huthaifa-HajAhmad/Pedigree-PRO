import { beforeEach, expect, it, vi } from "vitest";
import { exportPPTX } from "@/lib/exporters/pptxExporter";
import type { ExportCanvas, ExportEdge, ExportNode } from "@/lib/exporters/types";

type Shape = { shape: string; options: { points?: Array<{ curve?: { type: string; swAng: number } }> } };
const { shapes } = vi.hoisted(() => ({ shapes: [] as Shape[] }));
vi.mock("pptxgenjs", () => ({
  default: class {
    ShapeType = { rect: "rect", ellipse: "ellipse", diamond: "diamond", triangle: "triangle", line: "line", custGeom: "custGeom" };
    addSlide() {
      return {
        background: {},
        addShape(shape: string, options: Shape["options"]) {
          shapes.push({ shape, options });
        },
        addText() {},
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
});

const person = (id: string, x: number, type: ExportNode["type"] = "male"): ExportNode => ({
  id, type, affected: false, carrier: false, deceased: false, proband: false, label: id, age: "", x, y: 120,
});
const edge = (id: string, type: ExportEdge["type"], sourceId: string, targetId: string): ExportEdge => ({ id, type, sourceId, targetId });
const arcShapes = () => shapes.filter((s) => s.shape === "custGeom" && s.options.points?.some((p) => p.curve?.type === "arc"));

// A couple a–b with g between them: the couple becomes a loop below the row.
const nodes = [person("a", 100), person("g", 300, "female"), person("b", 500)];

it("draws a couple loop with native arcs for its hops", async () => {
  const canvas: ExportCanvas = { nodes, edges: [edge("ab", "couple", "a", "b")] };
  await exportPPTX({ title: "Loop" }, canvas);
  expect(shapes.filter((s) => s.shape === "custGeom").length).toBeGreaterThanOrEqual(1);
});

it("draws a consanguinity loop as two strokes, each with arcs at its crossings", async () => {
  const canvas: ExportCanvas = { nodes, edges: [edge("ab", "consanguinity", "a", "b")] };
  await exportPPTX({ title: "Loop" }, canvas);
  const loopStrokes = shapes.filter((s) => s.shape === "custGeom");
  expect(loopStrokes.length).toBe(2);
});

it("keeps a straight couple line when no one sits between the partners", async () => {
  const canvas: ExportCanvas = { nodes: [person("a", 100), person("b", 300, "female")], edges: [edge("ab", "couple", "a", "b")] };
  await exportPPTX({ title: "Straight" }, canvas);
  expect(shapes.some((s) => s.shape === "custGeom")).toBe(false);
  expect(shapes.some((s) => s.shape === "line")).toBe(true);
});

it("uses a half-circle arc (180 degrees) for a hop where one loop crosses another", async () => {
  // Loop c–d starts inside loop a–b, so its leg at c crosses a–b's line and that line hops over it.
  const crossing = [...nodes, person("c", 200), person("d", 600, "female")];
  const canvas: ExportCanvas = {
    nodes: crossing,
    edges: [edge("ab", "couple", "a", "b"), edge("cd", "couple", "c", "d")],
  };
  await exportPPTX({ title: "Crossing" }, canvas);
  const sweeps = arcShapes().flatMap((s) => (s.options.points ?? []).flatMap((p) => (p.curve ? [Math.abs(p.curve.swAng)] : [])));
  expect(sweeps.length).toBeGreaterThan(0);
  for (const sweep of sweeps) expect(sweep).toBe(180);
});
