import { afterEach, expect, it, vi } from "vitest";
import { exportClinicalReport } from "@/lib/exporters/clinicalReportExporter";
import type { ExportCanvas } from "@/lib/exporters/types";
import * as capture from "@/lib/exporters/svgCapture";
import * as downloads from "@/lib/exporters/utils";

afterEach(() => {
  vi.restoreAllMocks();
});

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC";

// The child is affected, and so is the father. The mother is recorded as unaffected and has an affected parent
// (so she has a prior figure). Her affected child is covered by the affected father. The report lists the proband
// and each recorded unaffected parent, each under its own heading.
const family: ExportCanvas = {
  nodes: [
    { id: "gf", type: "male", affected: true, carrier: false, deceased: false, proband: false, label: "Grandfather", age: "", x: 120, y: -120 },
    { id: "f", type: "male", affected: true, carrier: false, deceased: false, proband: false, label: "Father", age: "", x: 0, y: 0 },
    { id: "m", type: "female", affected: false, carrier: false, deceased: false, proband: false, label: "Mother", age: "", x: 120, y: 0, phenotypeStatus: "unaffected" },
    { id: "c", type: "male", affected: true, carrier: false, deceased: false, proband: true, label: "Child", age: "", x: 60, y: 120 },
  ],
  edges: [
    { id: "couple", type: "couple", sourceId: "f", targetId: "m" },
    { id: "gp-m", type: "parent-child", sourceId: "gf", targetId: "m" },
    { id: "to-f", type: "parent-child", sourceId: "f", targetId: "c" },
    { id: "to-m", type: "parent-child", sourceId: "m", targetId: "c" },
  ],
};

async function reportPdfText(canvas: ExportCanvas): Promise<string> {
  vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: PNG, vb: { x: 0, y: 0, w: 100, h: 100 } });
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  await exportClinicalReport({ title: "Test" }, canvas);
  const blob = downloadSpy.mock.calls[0]![0] as Blob;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

// Basis lines start a new text line in the PDF, so their first words are matched, not the whole sentence.
const COVERED_LINE = "An affected child is used together";

it("gives the unaffected parent their own heading, and prints their basis lines under it", async () => {
  const pdf = await reportPdfText(family);
  const parentHeading = pdf.indexOf("Analysis subject: Mother");
  expect(parentHeading).toBeGreaterThan(-1);
  expect(parentHeading).toBeGreaterThan(pdf.indexOf("Analysis subject: Child"));
  expect(pdf.indexOf(COVERED_LINE, parentHeading)).toBeGreaterThan(parentHeading);
});
