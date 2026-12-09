import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Every jsPDF call is recorded in order, so the snapshot shows exactly what is drawn on the page.
const { calls, doc } = vi.hoisted(() => {
  const calls: unknown[][] = [];
  const doc = new Proxy({}, {
    get: (_target, method: string) => {
      if (method === "getTextWidth") return (text: string) => { calls.push([method, text]); return text.length * 1.5; };
      if (method === "output") return (type: string) => { calls.push([method, type]); return new Blob(["%PDF"]); };
      return (...args: unknown[]) => { calls.push([method, ...args]); };
    },
  });
  return { calls, doc };
});

vi.mock("jspdf", () => ({
  jsPDF: class {
    constructor(options: unknown) {
      calls.push(["new jsPDF", options]);
      return doc;
    }
  },
}));

const capture = vi.hoisted(() => ({ dataUrl: "data:image/png;base64,AAAA", vb: { x: 0, y: 0, w: 400, h: 300 } }));
vi.mock("@/lib/exporters/svgCapture", () => ({
  capturePedigreeImage: vi.fn(async () => capture),
}));

const download = vi.hoisted(() => ({ triggerDownload: vi.fn(async () => {}) }));
vi.mock("@/lib/exporters/utils", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
  triggerDownload: download.triggerDownload,
}));

import type { jsPDF } from "jspdf";
import { exportPDF, drawShadedCircleInPdf } from "@/lib/exporters/pdfExporter";
import type { ExportCanvas } from "@/lib/exporters/types";

const person = (id: string, type: ExportCanvas["nodes"][number]["type"], over: Partial<ExportCanvas["nodes"][number]> = {}) => ({
  id, type, affected: false, carrier: false, deceased: false, proband: false, label: "", age: "", x: 0, y: 0, ...over,
});

const canvas: ExportCanvas = {
  nodes: [
    person("m", "male", { affected: true, carrier: true }),
    person("f", "female", { deceased: true, stillbirth: true }),
    person("u", "unknown", { phenotypeStatus: "unknown", shading: "left-half", colorQ1: "#ff0000" }),
    person("p", "pregnancy"),
    person("s", "sab"),
  ],
  edges: [
    { id: "e1", type: "couple", sourceId: "m", targetId: "f" },
    { id: "e2", type: "consanguinity", sourceId: "m", targetId: "u" },
    { id: "e3", type: "divorced", sourceId: "f", targetId: "p" },
    { id: "e4", type: "separated", sourceId: "u", targetId: "s" },
  ],
  annotations: [],
};

describe("exportPDF drawing sequence", () => {
  beforeEach(() => {
    calls.length = 0;
    download.triggerDownload.mockClear();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-04T12:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws a landscape page with the legend, notes and footer for a wide pedigree", async () => {
    await exportPDF({ title: "Family A", notes: "Checked 2026" }, canvas);
    expect(calls).toMatchSnapshot();
    expect(download.triggerDownload).toHaveBeenCalledWith(expect.any(Blob), "Family_A.pdf");
  });

  it("uses a portrait page for a tall pedigree and omits notes when there are none", async () => {
    capture.vb = { x: 0, y: 0, w: 200, h: 400 };
    try {
      await exportPDF({ title: "Tall" }, canvas);
    } finally {
      capture.vb = { x: 0, y: 0, w: 400, h: 300 };
    }
    expect(calls[0]).toEqual(["new jsPDF", { orientation: "portrait", unit: "mm", format: "a4" }]);
    expect(calls.some((c) => c[0] === "text" && String(c[1]).startsWith("Notes:"))).toBe(false);
  });
});

describe("drawShadedCircleInPdf", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it.each([
    "solid", "striped", "cross-hatched", "dots", "none", "left-half", "right-half", "top-half", "bottom-half", "quadrant", "q1,q4",
  ])("draws the %s shading on a circle", (style) => {
    drawShadedCircleInPdf(doc as unknown as jsPDF, 10, 20, 4, style);
    expect(calls).toMatchSnapshot();
  });
});
