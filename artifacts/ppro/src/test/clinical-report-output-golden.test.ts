import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { exportClinicalReport } from "@/lib/exporters/clinicalReportExporter";
import type { ExportAnnotation, ExportCanvas, ExportEdge, ExportNode } from "@/lib/exporters/types";
import * as capture from "@/lib/exporters/svgCapture";
import * as downloads from "@/lib/exporters/utils";

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-03-04T12:00:00Z"));
  vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: PNG, vb: { x: 0, y: 0, w: 100, h: 100 } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function reportContent(info: { title: string; patientId?: number | null; notes?: string | null }, canvas: ExportCanvas,
  options: { penetrance?: number; carrierFrequency?: number } = {}): Promise<string> {
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  await exportClinicalReport(info, canvas, options);
  const blob = downloadSpy.mock.calls[0]![0] as Blob;
  const content = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob, "latin1");
  });
  // jsPDF picks a random document id on every run, and writes the creation date in the machine's time zone.
  // Neither affects the drawing, so both are replaced to keep the snapshot the same on every computer.
  return content
    .replace(/\/ID \[ <[0-9A-F]+> <[0-9A-F]+> \]/g, "/ID [ <id> <id> ]")
    .replace(/\/CreationDate \(D:[^)]*\)/g, "/CreationDate (D:<date>)");
}

// A three-generation family with a consanguineous union, a recorded unaffected parent of the proband,
// notes, conditions and enough people and annotations to fill several pages.
function largeFamily(): ExportCanvas {
  const nodes: ExportNode[] = [];
  const edges: ExportEdge[] = [];
  const perRow = 6;
  for (let g = 0; g < 4; g++) {
    for (let i = 0; i < perRow; i++) {
      const id = `g${g}p${i}`;
      nodes.push({
        id,
        type: i % 2 ? "female" : "male",
        affected: (g + i) % 3 === 0,
        carrier: (g + i) % 4 === 1,
        deceased: (g + i) % 5 === 2,
        proband: g === 3 && i === 0,
        phenotypeStatus: (g + i) % 7 === 3 ? "unknown" : (g === 1 && i === 0 ? "unaffected" : undefined),
        label: `P${g}-${i}`,
        age: `${20 + g * 12 + i}`,
        condition: (g + i) % 3 === 0 ? "Retinoblastoma with a long condition name" : undefined,
        notes: i % 2 ? `Clinical note for ${id}, recorded at the visit and repeated for length` : undefined,
        x: 120 + i * 110,
        y: 120 + g * 120,
      });
      if (g > 0) {
        edges.push({ id: `pc-${g}-${i}-a`, type: "parent-child", sourceId: `g${g - 1}p${(2 * Math.floor(i / 2)) % perRow}`, targetId: id });
        edges.push({ id: `pc-${g}-${i}-b`, type: "parent-child", sourceId: `g${g - 1}p${(2 * Math.floor(i / 2) + 1) % perRow}`, targetId: id });
      }
    }
    for (let k = 0; k < perRow / 2; k++) {
      edges.push({ id: `couple-${g}-${k}`, type: k === 1 ? "consanguinity" : "couple", sourceId: `g${g}p${2 * k}`, targetId: `g${g}p${2 * k + 1}` });
    }
  }
  const annotations: ExportAnnotation[] = Array.from({ length: 14 }, (_, i) => ({
    nodeId: `g${i % 4}p${i % perRow}`,
    text: `Annotation ${i} with enough words to wrap across the width of the annotation line in the report`,
    color: "#2563eb",
    fontSize: 10,
    position: "below",
  }));
  annotations.push({ nodeId: "", text: "A free annotation", color: "#000000", fontSize: 10, position: "above" });
  return { nodes, edges, annotations };
}

it("writes the same report for a small pedigree with a proband", async () => {
  const canvas: ExportCanvas = {
    nodes: [{ id: "i", type: "male", affected: true, carrier: false, deceased: false, proband: true, label: "I", age: "", x: 0, y: 0 }],
    edges: [],
  };
  expect(await reportContent({ title: "Small" }, canvas, { penetrance: 0.8, carrierFrequency: 0.02 })).toMatchSnapshot();
});

it("writes the same report for a large family across several pages", async () => {
  const content = await reportContent({ title: "Large family", patientId: 42, notes: "Referred for genetic counselling." }, largeFamily(),
    { penetrance: 0.5 });
  expect(content).toMatchSnapshot();
});

it("writes the same report when no pedigree is present", async () => {
  expect(await reportContent({ title: "Empty", notes: "No general pedigree notes documented." }, { nodes: [], edges: [] })).toMatchSnapshot();
});
