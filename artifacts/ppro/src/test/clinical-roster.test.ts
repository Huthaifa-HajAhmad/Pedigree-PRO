import { jsPDF } from "jspdf";
import { describe, expect, it, vi } from "vitest";
import { familyB } from "./fixtures/family-b";
import { drawRosterTable } from "@/lib/exporters/clinical-roster";
import type { ExportCanvas } from "@/lib/exporters/types";
import { computeAutoLabels } from "@/lib/pedigree-labels";

describe("Clinical roster", () => {
  it("identifies people the way the diagram does, including married-in partners", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    // II6 married into the family, so no parents are recorded for them.
    const marriedIn = canvas.nodes.filter((n) => n.id === "II6");
    const doc = new jsPDF();
    const text = vi.spyOn(doc, "text");

    drawRosterTable(
      doc,
      { left: 12, width: 186, bottom: 272, breakPage: () => 32 },
      marriedIn,
      { labels: computeAutoLabels(canvas.nodes, canvas.edges), relations: new Map(), font: "helvetica" },
      32,
    );

    const inColumn = (x: number) => text.mock.calls.filter((call) => call[1] === x).map((call) => call[0]);
    expect(inColumn(12 + 2)).toEqual(["Individual", "female (II:6)"]);
    expect(inColumn(12 + 30 + 2)).toEqual(["Gen", "II"]);
  });

  it("wraps a long list of statuses inside its column", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    const everything = canvas.nodes
      .filter((n) => n.id === "III1")
      .map((n) => ({ ...n, proband: true, affected: true, carrier: true, deceased: true }));
    const doc = new jsPDF();
    const text = vi.spyOn(doc, "text");

    drawRosterTable(
      doc,
      { left: 12, width: 186, bottom: 272, breakPage: () => 32 },
      everything,
      { labels: new Map(), relations: new Map(), font: "helvetica" },
      32,
    );

    const statusColumnX = 12 + 30 + 14 + 2;
    const lines = text.mock.calls.filter((call) => call[1] === statusColumnX && call[0] !== "Status");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((call) => call[0]).join(" ")).toBe("Proband, Affected, Carrier, Deceased");
    for (const call of lines) expect(doc.getTextWidth(String(call[0]))).toBeLessThanOrEqual(28 - 4);
  });

  it("continues a row that is taller than a page, keeping every word above the footer", () => {
    const canvas = familyB() as unknown as ExportCanvas;
    const words = Array.from({ length: 1500 }, (_, i) => `w${i}`);
    const people = canvas.nodes.filter((n) => n.id === "III1").map((n) => ({ ...n, notes: words.join(" ") }));
    const doc = new jsPDF();
    const text = vi.spyOn(doc, "text");
    const breakPage = vi.fn(() => 32);

    const end = drawRosterTable(
      doc,
      { left: 12, width: 186, bottom: 272, breakPage },
      people,
      { labels: new Map(), relations: new Map(), font: "helvetica" },
      32,
    );

    expect(breakPage.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(end).toBeLessThanOrEqual(272);
    for (const call of text.mock.calls) expect(call[2] as number).toBeLessThanOrEqual(272);
    const notesX = 12 + 30 + 14 + 28 + 38 + 2;
    const notes = text.mock.calls.filter((call) => call[1] === notesX && call[0] !== "Clinical Notes");
    expect(notes.map((call) => call[0]).join(" ")).toBe(words.join(" "));
  });
});
