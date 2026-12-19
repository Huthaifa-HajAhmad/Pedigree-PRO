import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { jsPDF } from "jspdf";
import { afterEach, describe, expect, it, vi } from "vitest";
import { familyB } from "./fixtures/family-b";
import type { ExportCanvas, ExportInfo } from "@/lib/exporters/types";

const ARABIC = /[\u0600-\u06FF]/;

describe("PDF exports", () => {
  afterEach(() => {
    vi.doUnmock("jspdf");
    vi.doUnmock("@/lib/exporters/svgCapture");
    vi.doUnmock("@/lib/exporters/utils");
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  /** Runs an export through the real jsPDF and returns everything it drew. */
  async function exportAndRecord(info: ExportInfo, canvas: ExportCanvas, kind: "report" | "diagram" = "report") {
    const drawn: Array<{ text: string; font: string; rtl: boolean; y: number }> = [];
    const actual = await vi.importActual<typeof import("jspdf")>("jspdf");
    vi.doMock("jspdf", () => ({
      jsPDF: function RecordingJsPDF(...args: ConstructorParameters<typeof actual.jsPDF>) {
        const doc: jsPDF = new actual.jsPDF(...args);
        const draw = doc.text.bind(doc);
        doc.text = (text, x, y, ...rest) => {
          const rtl = Boolean((rest[0] as { isInputRtl?: boolean } | undefined)?.isInputRtl);
          drawn.push({ text: [text].flat().join(" "), font: doc.getFont().fontName, rtl, y: y as number });
          return draw(text, x, y, ...rest);
        };
        doc.addImage = () => doc;
        return doc;
      },
    }));
    vi.doMock("@/lib/exporters/svgCapture", () => ({
      capturePedigreeImage: async () => ({ dataUrl: "data:image/png;base64,", vb: { x: 0, y: 0, w: 600, h: 400 } }),
    }));
    vi.doMock("@/lib/exporters/utils", async (importOriginal) => ({
      ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
      triggerDownload: vi.fn(async () => {}),
    }));
    const fontFile = (url: string) => `src/assets/fonts/Cairo-${url.includes("Bold") ? "Bold" : "Regular"}.ttf`;
    vi.stubGlobal(
      "fetch",
      async (url: string) => new Response(new Uint8Array(readFileSync(resolve(process.cwd(), fontFile(url))))),
    );
    vi.resetModules();
    const { exportClinicalReport } = await import("@/lib/exporters/clinicalReportExporter");
    const { exportPDF } = await import("@/lib/exporters/pdfExporter");
    await (kind === "report" ? exportClinicalReport : exportPDF)(info, canvas);
    return drawn;
  }

  it("draws the whole report in Cairo, and Arabic right to left, wherever the user typed it", async () => {
    const family = familyB() as unknown as ExportCanvas;
    const canvas: ExportCanvas = {
      ...family,
      nodes: family.nodes.map((n) => {
        if (n.id === "III1") return { ...n, label: "ليلى" };
        if (n.id === "III2") return { ...n, affected: true, label: "هدى", notes: "سكري منذ الطفولة" };
        return n;
      }),
      annotations: [{ nodeId: "III2", text: "مراجعة بعد شهر", position: "below", color: "#508250", fontSize: 11 }],
    };
    const drawn = await exportAndRecord({ title: "عائلة الحاج", patientId: 1, notes: "زواج أقارب" }, canvas);

    const arabic = drawn.filter((d) => ARABIC.test(d.text));
    for (const expected of ["عائلة الحاج", "زواج أقارب", "ليلى", "هدى", "سكري منذ الطفولة", "مراجعة بعد شهر", "أخت"]) {
      expect(
        arabic.some((d) => d.text.includes(expected)),
        expected,
      ).toBe(true);
    }
    expect(drawn.filter((d) => d.font !== "Cairo")).toEqual([]);
    // Text that starts in Arabic reads right to left; "Analysis subject: …" stays left to right.
    expect(drawn.find((d) => d.text === "عائلة الحاج")?.rtl).toBe(true);
    expect(drawn.find((d) => d.text.startsWith("Analysis subject"))?.rtl).toBe(false);
  });

  it("names unnamed relatives in the risk notes as the diagram does, not by internal id", async () => {
    const family = familyB() as unknown as ExportCanvas;
    const canvas = { ...family, nodes: family.nodes.map((n) => (n.id === "II5" ? { ...n, affected: true } : n)) };

    const drawn = await exportAndRecord({ title: "Family", patientId: 1, notes: null }, canvas);

    const notes = drawn.map((d) => d.text).join(" ");
    expect(notes).toContain("Maternal uncle (II:5)");
    expect(notes).not.toContain("II5");
  });

  it("uses diagram labels for an unnamed proband and unnamed people with annotations", async () => {
    const family = familyB() as unknown as ExportCanvas;
    const canvas: ExportCanvas = {
      ...family,
      annotations: [{ nodeId: "II6", text: "Seen", position: "below", color: "#508250", fontSize: 11 }],
    };

    const drawn = await exportAndRecord({ title: "Family", patientId: 1, notes: null }, canvas);

    const texts = drawn.map((d) => d.text);
    expect(texts).toContain("Analysis subject: III:1 - Proband");
    expect(texts).toContain("II:6:");
  });

  it("prints every line of long annotations without running into the footer", async () => {
    const family = familyB() as unknown as ExportCanvas;
    const words = Array.from({ length: 200 }, (_, i) => `n${i}`).join(" ");
    const annotation = { nodeId: "II6", text: words, position: "below" as const, color: "#508250", fontSize: 11 };
    const canvas: ExportCanvas = { ...family, annotations: Array.from({ length: 12 }, () => annotation) };

    const drawn = await exportAndRecord({ title: "Family", patientId: 1, notes: null }, canvas);

    const lines = drawn.filter((d) => /\bn\d+\b/.test(d.text));
    expect(
      lines
        .map((d) => d.text)
        .join(" ")
        .split(" ")
        .filter((w) => w === "n199"),
    ).toHaveLength(12);
    // The footer rule sits 8 mm above the bottom of the 297 mm page.
    for (const line of lines) expect(line.y).toBeLessThan(297 - 8);
  });

  it("sets an Arabic family title in Cairo, right to left, on the diagram printout", async () => {
    const drawn = await exportAndRecord(
      { title: "عائلة الحاج", patientId: 1, notes: null },
      familyB() as unknown as ExportCanvas,
      "diagram",
    );
    expect(drawn.find((d) => d.text === "عائلة الحاج")).toMatchObject({ font: "Cairo", rtl: true });
    expect(drawn.filter((d) => d.font !== "Cairo")).toEqual([]);
  });
});
