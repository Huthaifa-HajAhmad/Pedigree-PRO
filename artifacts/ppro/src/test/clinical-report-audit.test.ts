import { afterEach, expect, it, vi } from "vitest";
import { exportClinicalReport } from "@/lib/exporters/clinicalReportExporter";
import type { ExportCanvas } from "@/lib/exporters/types";
import * as capture from "@/lib/exporters/svgCapture";
import * as downloads from "@/lib/exporters/utils";
import * as calculator from "@/lib/risk-calculator";

afterEach(() => {
  vi.restoreAllMocks();
});

it("prints the full-penetrance assumption for a dominant pedigree", async () => {
  const captureSpy = vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC", vb: { x: 0, y: 0, w: 100, h: 100 } });
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  const person = { id: "i", type: "male" as const, affected: true, carrier: false, deceased: false, proband: true, label: "I", age: "", x: 0, y: 0 };
  await exportClinicalReport({ title: "Test" }, { nodes: [person], edges: [] });
  const blob = downloadSpy.mock.calls[0]![0] as Blob;
  const pdf = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
  expect(pdf).toContain("No penetrance value was supplied");
  captureSpy.mockRestore();
  downloadSpy.mockRestore();
});

const singlePerson: ExportCanvas = {
  nodes: [{ id: "i", type: "male", affected: true, carrier: false, deceased: false, proband: true, label: "I", age: "", x: 0, y: 0 }],
  edges: [],
};

async function reportPdfText(
  options?: { penetrance?: number; carrierFrequency?: number },
  canvas: ExportCanvas = singlePerson,
): Promise<string> {
  vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC", vb: { x: 0, y: 0, w: 100, h: 100 } });
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  await exportClinicalReport({ title: "Test" }, canvas, options);
  const blob = downloadSpy.mock.calls[0]![0] as Blob;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

// The number drawn right after a summary label, such as "Relationships" followed by "1".
function summaryCount(pdf: string, label: string): string | undefined {
  return new RegExp(`\\(${label}\\) Tj[\\s\\S]*?\\((\\d+)\\) Tj`).exec(pdf)?.[1];
}

it("prints the penetrance used, with its effect on the figures, when one is given", async () => {
  const pdf = await reportPdfText({ penetrance: 0.8 });
  expect(pdf).toContain("Penetrance used: 80%");
  expect(pdf).toContain("Penetrance set to 80%.");
});

it("prints that penetrance is not set when none is given", async () => {
  const pdf = await reportPdfText();
  expect(pdf).toContain("Penetrance used: not set");
});

it("prints the carrier frequency used when one is given", async () => {
  const pdf = await reportPdfText({ penetrance: 0.8, carrierFrequency: 1 / 50 });
  expect(pdf).toContain("Carrier frequency used: 1 in 50");
});

it("prints that the carrier frequency is not set when none is given", async () => {
  const pdf = await reportPdfText();
  expect(pdf).toContain("Carrier frequency used: not set");
});

it("gives the carrier frequency to the recessive (AR) risk calculation", async () => {
  const riskSpy = vi.spyOn(calculator, "computeRisk");
  await reportPdfText({ carrierFrequency: 1 / 50 });
  const arCall = riskSpy.mock.calls.find((call) => call[3] === "AR");
  expect(arCall?.[4]).toBe(1 / 50);
});

it.each([false, true])("prints all clinical results in the PDF (affected = %s)", async affected => {
  const captureSpy = vi.spyOn(capture, "capturePedigreeImage").mockResolvedValue({ dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC", vb: { x: 0, y: 0, w: 100, h: 100 } });
  const downloadSpy = vi.spyOn(downloads, "triggerDownload").mockResolvedValue(undefined);
  const person = { id: "i", type: "unknown" as const, affected: false, carrier: false, deceased: false, proband: true, label: "I", age: "", x: 0, y: 0 };
  const nodes = affected ? [{ ...person, affected }, { ...person, id: "p", carrier: true, proband: false }] : [person];
  const edges = affected ? [{ id: "pair", type: "couple" as const, sourceId: "i", targetId: "p" }] : [];
  const riskSpy = vi.spyOn(calculator, "computeRisk");
  if (affected) riskSpy.mockReturnValueOnce({
    entries: ["First result", "Second result", "Third result"].map(label => ({
      label, value: 0.5, tier: "high", percent: "50%", kind: "transmission", subject: "self",
    })),
    confidence: "inferred", basis: ["First assumption.", "Second assumption."],
  });
  await exportClinicalReport({ title: "Test" }, { nodes, edges });
  const blob = downloadSpy.mock.calls[0]![0] as Blob;
  const pdf = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
  expect(pdf).toContain("Insufficient evidence");
  expect(pdf).toContain("X-linked inbreeding unavailable");
  if (affected) {
    expect(pdf).toContain("Third result");
    expect(pdf).toContain("Second assumption.");
  }
  riskSpy.mockRestore();
  expect(downloadSpy.mock.calls[0]![1]).toMatch(/\.pdf$/);
  captureSpy.mockRestore();
  downloadSpy.mockRestore();
});

// A couple of two people, plus a parent-child link that points to a person who was deleted.
const withStaleLink: ExportCanvas = {
  nodes: [
    { id: "i", type: "male", affected: true, carrier: false, deceased: false, proband: true, label: "I", age: "", x: 0, y: 0 },
    { id: "p", type: "female", affected: false, carrier: false, deceased: false, proband: false, label: "P", age: "", x: 120, y: 0 },
  ],
  edges: [
    { id: "couple", type: "couple", sourceId: "i", targetId: "p" },
    { id: "stale", type: "parent-child", sourceId: "gone", targetId: "i" },
  ],
};

it("exports a pedigree with a link to a missing person without failing", async () => {
  const pdf = await reportPdfText({ penetrance: 0.8 }, withStaleLink);
  expect(pdf).toContain("Penetrance used: 80%");
});

it("does not count a link to a missing person in the summary", async () => {
  const pdf = await reportPdfText(undefined, withStaleLink);
  expect(summaryCount(pdf, "Relationships")).toBe("1");
  expect(summaryCount(pdf, "Parent-Child Links")).toBe("0");
});
