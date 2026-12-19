import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { jsPDF } from "jspdf";
import { describe, expect, it, vi } from "vitest";
import { familyB } from "./fixtures/family-b";
import { drawLines, drawText, hasArabic } from "@/lib/exporters/arabic-text";
import { PROBAND_TERM, relationsToProband } from "@/lib/exporters/relation-labels";
import { loadReportFont, REPORT_FONT, ReportFontError } from "@/lib/exporters/report-font";
import type { ExportCanvas } from "@/lib/exporters/types";

// Vitest runs from the package root (artifacts/ppro); under jsdom import.meta.url is not a file URL.
const bundled = (weight: "Regular" | "Bold") =>
  Promise.resolve(readFileSync(resolve(process.cwd(), `src/assets/fonts/Cairo-${weight}.ttf`)).toString("base64"));

async function reportDoc() {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  expect(await loadReportFont(doc, "", bundled)).toBe(REPORT_FONT);
  return doc;
}

describe("Report font", () => {
  it("covers every style the report uses and embeds Cairo in the PDF", async () => {
    const doc = await reportDoc();
    expect(doc.getFontList()[REPORT_FONT]).toEqual(["normal", "italic", "bold", "bolditalic"]);
    doc.setFont(REPORT_FONT, "bold");
    doc.text("Report ابن الخال", 20, 20);
    expect(doc.output()).toMatch(/\/BaseFont \/\S*Cairo/);
  });

  it.each(["normal", "bold"])("has a glyph for every Latin and joined Arabic shape (%s)", async (style) => {
    const doc = await reportDoc();
    doc.setFont(REPORT_FONT, style);
    const font = doc.getFont() as unknown as { metadata: { characterToGlyph: (code: number) => number } };
    const shape = (jsPDF.API as unknown as { processArabic: (text: string) => string }).processArabic;
    const letters = [..."ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي"];
    const words = [...letters.flatMap((l) => [l, `${l}ب`, `ب${l}ب`, `ب${l}`]), "لا", "الله", "Aa1()>:—%"];
    const missing = [...words.map((w) => shape(w)).join("")].filter(
      (ch) => ch !== " " && !font.metadata.characterToGlyph(ch.codePointAt(0)!),
    );
    expect(missing).toEqual([]);
  });

  const offline = () => Promise.reject(new Error("offline"));

  it("falls back to Helvetica when the font cannot load and nothing needs it", async () => {
    const doc = new jsPDF();
    expect(await loadReportFont(doc, { title: "Family" }, offline)).toBe("helvetica");
    expect(doc.getFontList()[REPORT_FONT]).toBeUndefined();
  });

  it("stops the export, instead of printing garbage, when Arabic text needs the missing font", async () => {
    await expect(loadReportFont(new jsPDF(), { notes: "زواج أقارب" }, offline)).rejects.toThrow(ReportFontError);
  });
});

describe("Right-to-left text", () => {
  const rtl = expect.objectContaining({ isInputRtl: true });

  it("is drawn right to left only when its first letter is Arabic", async () => {
    expect(hasArabic("ابن العم")).toBe(true);
    const doc = await reportDoc();
    const text = vi.spyOn(doc, "text");
    drawText(doc, "علي (III:4)", 20, 20);
    drawText(doc, "Ali علي", 20, 30);
    expect(text.mock.calls).toEqual([
      ["علي (III:4)", 20, 20, rtl],
      ["Ali علي", 20, 30, undefined],
    ]);
  });

  it("gives every wrapped line the direction of the whole paragraph", async () => {
    const doc = await reportDoc();
    const text = vi.spyOn(doc, "text");
    drawLines(doc, ["سكري منذ", "since 2019"], 20, 20, 5);
    expect(text.mock.calls).toEqual([
      ["سكري منذ", 20, 20, rtl],
      ["since 2019", 20, 25, rtl],
    ]);
  });
});

describe("Relationship to the proband in the clinical report", () => {
  it("labels each person in English and Arabic from the proband's side", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    const labels = relationsToProband(canvas);
    expect(labels.get("III1")).toEqual(PROBAND_TERM);
    // III1's mother II4 is a sister of II5, so III4 is III1's maternal first cousin.
    expect(labels.get("III4")).toEqual({ en: "First cousin", ar: "ابن الخال" });
    expect(labels.get("II3")).toEqual({ en: "Father", ar: "أب" });
  });

  it("writes in-law chains without arrows, which the report font cannot draw", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    const chain = relationsToProband(canvas).get("II6")!;
    expect(chain.en).toContain(" > ");
    expect(`${chain.en}${chain.ar}`).not.toMatch(/[→←]/);
  });

  it("is empty when the pedigree has no proband", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    const noProband = { ...canvas, nodes: canvas.nodes.map((n) => ({ ...n, proband: false })) };
    expect(relationsToProband(noProband).size).toBe(0);
  });
});
