import { beforeEach, expect, it, vi } from "vitest";
import { exportPPTX } from "@/lib/exporters/pptxExporter";
import { svgToCustomPath } from "@/lib/exporters/path-points";
import { familyDropPaths } from "@/features/pedigree-editor/canvas/family-geometry";
import { DEFAULT_CANVAS_CONFIG } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { ExportCanvas, ExportEdge, ExportNode } from "@/lib/exporters/types";

type Shape = { shape: string; options: { w?: number; points?: unknown[] } };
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

const person = (id: string, x: number, y: number, type: ExportNode["type"] = "male"): ExportNode => ({
  id, type, affected: false, carrier: false, deceased: false, proband: false, label: id, age: "", x, y,
});
const edge = (id: string, type: ExportEdge["type"], sourceId: string, targetId: string): ExportEdge => ({ id, type, sourceId, targetId });

// Couple a–b with g between them (a loop), and one child k under the middle of the couple.
const nodes = [person("a", 100, 120), person("g", 300, 120, "female"), person("b", 500, 120, "female"), person("k", 300, 260)];
const edges = [
  edge("ab", "couple", "a", "b"),
  edge("ak", "parent-child", "a", "k"),
  edge("bk", "parent-child", "b", "k"),
];

// Two children under a couple with no couple line: the drop hangs below the parents.
const multiNodes = [person("p", 100, 120), person("q", 300, 120, "female"), person("c1", 150, 260), person("c2", 220, 260), person("c3", 290, 260, "female")];
const multiEdges = [
  edge("pc1", "parent-child", "p", "c1"), edge("qc1", "parent-child", "q", "c1"),
  edge("pc2", "parent-child", "p", "c2"), edge("qc2", "parent-child", "q", "c2"),
  edge("pc3", "parent-child", "p", "c3"), edge("qc3", "parent-child", "q", "c3"),
];

const freeform = () => shapes.filter((s) => s.shape === "custGeom");

it("draws a family drop from a loop as one freeform path, with no elbow lines", async () => {
  await exportPPTX({ title: "Family" }, { nodes, edges });
  // The couple loop and the family drop are one freeform each.
  expect(freeform()).toHaveLength(2);
  expect(shapes.some((s) => s.shape === "line" && s.options.w === 0)).toBe(false);
});

it("draws the family drop with the same path points as the screen", async () => {
  const familyD = familyDropPaths({
    parentIds: ["a", "b"], childIds: ["k"], nodes, edges, edgeType: "couple", annotations: [],
    showAutoLabels: false, config: DEFAULT_CANVAS_CONFIG,
  });
  expect(familyD).not.toBeNull();
  const expectedPoints = svgToCustomPath(familyD!.join(" "), (x, y) => ({ x, y }), 1).points.length;

  await exportPPTX({ title: "Family" }, { nodes, edges });
  const drops = freeform().filter((s) => (s.options.points?.length ?? 0) === expectedPoints);
  expect(drops).toHaveLength(1);
});

it("draws a multi-child family as one freeform that includes the bar", async () => {
  const canvas: ExportCanvas = { nodes: multiNodes, edges: multiEdges };
  await exportPPTX({ title: "Multi" }, canvas);
  // One freeform for the whole family, including the drop, the bar and every child drop.
  expect(freeform()).toHaveLength(1);
});

