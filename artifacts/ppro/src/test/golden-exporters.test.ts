import { create_pedigree, export_pedigree_ppro, initDb, wipe_all_data } from "@workspace/browser-backend";
import { computeHash } from "@workspace/crypto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { exportHaploPainterCSV, exportPED } from "@/lib/export-formats";
import { computeLegendItems } from "@/lib/exporters/legend";
import { computeExportViewBox, prepareSvgForExport } from "@/lib/exporters/svgCapture";
import { computeGenerations } from "@/lib/exporters/utils";
import { generateThumbnail } from "@/lib/generate-thumbnail";

const GOLDEN_CANVAS: CanvasData = {
  nodes: [
    {
      id: "gf",
      type: "male",
      affected: false,
      carrier: true,
      deceased: true,
      proband: false,
      label: "I:1",
      age: "72",
      x: 120,
      y: 120,
    },
    {
      id: "gm",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "I:2",
      age: "70",
      x: 216.8,
      y: 120,
    },
    {
      id: "p1",
      type: "male",
      affected: false,
      carrier: true,
      deceased: false,
      proband: false,
      label: "II:1",
      age: "40",
      x: 120,
      y: 240,
    },
    {
      id: "p2",
      type: "female",
      affected: false,
      carrier: true,
      deceased: false,
      proband: false,
      label: "II:2",
      age: "38",
      x: 216.8,
      y: 240,
    },
    {
      id: "proband",
      type: "female",
      affected: true,
      carrier: false,
      deceased: false,
      proband: true,
      label: "III:1",
      age: "10",
      x: 120,
      y: 360,
    },
    {
      id: "twin",
      type: "female",
      affected: true,
      carrier: false,
      deceased: false,
      proband: false,
      label: "III:2",
      age: "10",
      x: 144.2,
      y: 360,
    },
  ],
  edges: [
    { id: "e_c0", type: "couple", sourceId: "gf", targetId: "gm" },
    { id: "e_pc0", type: "parent-child", sourceId: "gf", targetId: "p1" },
    { id: "e_pc1", type: "parent-child", sourceId: "gm", targetId: "p1" },
    { id: "e_c1", type: "consanguinity", sourceId: "p1", targetId: "p2" },
    {
      id: "e_pc2",
      type: "parent-child",
      sourceId: "p1",
      targetId: "proband",
      twinGroup: "tw1",
      twinType: "m",
    },
    {
      id: "e_pc3",
      type: "parent-child",
      sourceId: "p2",
      targetId: "proband",
      twinGroup: "tw1",
      twinType: "m",
    },
    {
      id: "e_pc4",
      type: "parent-child",
      sourceId: "p1",
      targetId: "twin",
      twinGroup: "tw1",
      twinType: "m",
    },
    {
      id: "e_pc5",
      type: "parent-child",
      sourceId: "p2",
      targetId: "twin",
      twinGroup: "tw1",
      twinType: "m",
    },
  ],
  annotations: [],
};

const GOLDEN_INFO = { title: "Golden Family", patientId: 7, notes: "Consanguineous MZ twins" };

describe("Golden Exporter Outputs", () => {
  beforeEach(async () => {
    await wipe_all_data();
    await initDb();
  });

  it("matches golden PLINK/LINKAGE PED format columns and family linkage", () => {
    const ped = exportPED(GOLDEN_INFO, GOLDEN_CANVAS);
    const dataRows = ped.split("\n").filter((line) => line.trim().length > 0 && !line.startsWith("#"));

    expect(dataRows).toEqual([
      "Golden_Family\tI_1\t0\t0\t1\t1",
      "Golden_Family\tI_2\t0\t0\t2\t1",
      "Golden_Family\tII_1\tI_1\tI_2\t1\t1",
      "Golden_Family\tII_2\t0\t0\t2\t1",
      "Golden_Family\tIII_1\tII_1\tII_2\t2\t2",
      "Golden_Family\tIII_2\tII_1\tII_2\t2\t2",
    ]);
  });

  it("matches golden HaploPainter TSV header, twin flags, consanguinity, and proband markers", () => {
    const tsv = exportHaploPainterCSV(GOLDEN_INFO, GOLDEN_CANVAS);
    const lines = tsv.trim().split("\n");
    expect(lines).toHaveLength(7); // 1 header + 6 individuals
    expect(lines[0]).toContain("ARE_TWINS\tARE_CONSANGUINEOUS");

    const p1Cols = lines[3]!.split("\t");
    expect(p1Cols[1]).toBe("II:1");
    expect(p1Cols[11]).toBe("yes"); // consanguineous union flag

    const probandCols = lines[5]!.split("\t");
    expect(probandCols[1]).toBe("III:1");
    expect(probandCols[8]).toBe("1"); // proband
    expect(probandCols[10]).toBe("m_tw1"); // MZ twin group
  });

  it("produces deterministic SVG thumbnail data URI with geometric shapes and proband marker", () => {
    const dataUrl = generateThumbnail(GOLDEN_CANVAS);
    expect(dataUrl.startsWith("data:image/svg+xml;charset=utf-8,")).toBe(true);

    const svg = decodeURIComponent(dataUrl.replace("data:image/svg+xml;charset=utf-8,", ""));
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain("<rect");
    expect(svg).toContain("<circle");
    expect(svg).toContain("<line");
    expect(svg).not.toContain("<script");
  });

  it("strips interactive overlays in prepareSvgForExport and computes padded bounding box", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const gridRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    gridRect.setAttribute("data-grid-rect", "true");
    const lasso = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    lasso.setAttribute("data-lasso", "true");
    svg.appendChild(gridRect);
    svg.appendChild(lasso);

    const { clone, vb } = prepareSvgForExport(svg, GOLDEN_CANVAS.nodes);
    expect(clone.querySelector('rect[data-grid-rect="true"]')).toBeNull();
    expect(clone.querySelector('rect[data-lasso="true"]')).toBeNull();

    const expectedVb = computeExportViewBox(GOLDEN_CANVAS.nodes);
    expect(vb.w).toBeGreaterThan(expectedVb.w * 0.5);
    expect(clone.getAttribute("viewBox")).toBe(`${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  });

  it("derives exact clinical legend items and generation map for exports", () => {
    const legend = computeLegendItems(GOLDEN_CANVAS);
    expect(legend.map((item) => item.label)).toEqual([
      "Male",
      "Female",
      "Affected",
      "Carrier",
      "Deceased",
      "Proband",
      "Consanguineous union",
    ]);

    const gens = computeGenerations(GOLDEN_CANVAS.nodes, GOLDEN_CANVAS.edges);
    expect(gens.get("gf")).toBe(1);
    expect(gens.get("p1")).toBe(2);
    expect(gens.get("proband")).toBe(3);
    expect(gens.get("twin")).toBe(3);
  });

  it("includes Unknown affected status (?) legend item when statusUnknown node is present", () => {
    const withUnknown: CanvasData = {
      ...GOLDEN_CANVAS,
      nodes: [
        ...GOLDEN_CANVAS.nodes,
        {
          id: "u1",
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: "III:3",
          age: "",
          x: 300,
          y: 360,
          interview: { statusUnknown: true },
        },
      ],
    };
    const legend = computeLegendItems(withUnknown);
    expect(legend).toContainEqual({ shape: "question", label: "Unknown affected status" });
  });

  it("emits canonical .ppro envelope matching SHA-256 content hash", () => {
    const canvasJson = JSON.stringify(GOLDEN_CANVAS);
    const created = create_pedigree({
      title: GOLDEN_INFO.title,
      canvas_data: canvasJson,
      notes: GOLDEN_INFO.notes,
      creator_key: "ed25519_golden_key",
    });

    const pproJson = export_pedigree_ppro({
      pedigree_id: created.id,
      exporter_key: "ed25519_golden_key",
    });
    const parsed = JSON.parse(pproJson);
    expect(parsed.format_version).toBe("1.0");
    expect(parsed.export_type).toBe("pedigree");
    expect(parsed.pedigree.canvas_hash).toBe(computeHash(canvasJson));
    expect(parsed.pedigree.canvas_data.nodes).toHaveLength(6);
    expect(parsed.pedigree.canvas_data.edges).toHaveLength(8);
  });

  it("emits Unknown status and structured features in clinical report roster", async () => {
    const renderedTexts: string[] = [];
    vi.doMock("jspdf", () => ({
      jsPDF: class MockJsPDF {
        setFillColor() {}
        rect() {}
        setDrawColor() {}
        setLineWidth() {}
        line() {}
        setTextColor() {}
        setFontSize() {}
        setFont() {}
        text(txt: string | string[]) {
          if (Array.isArray(txt)) renderedTexts.push(...txt);
          else renderedTexts.push(txt);
        }
        roundedRect() {}
        circle() {}
        triangle() {}
        lines() {}
        addImage() {}
        addPage() {}
        getTextWidth(txt: string) {
          return txt.length * 1.5;
        }
        splitTextToSize(txt: string) {
          return [txt];
        }
        output() {
          return new Blob(["pdf"], { type: "application/pdf" });
        }
      },
    }));
    vi.doMock("@/lib/exporters/svgCapture", () => ({
      capturePedigreeImage: async () => ({ dataUrl: "data:image/png;base64,", vb: { x: 0, y: 0, w: 600, h: 400 } }),
    }));
    vi.doMock("@/lib/exporters/utils", async (importOriginal) => {
      const orig = await importOriginal<typeof import("@/lib/exporters/utils")>();
      return { ...orig, triggerDownload: vi.fn(async () => {}) };
    });

    try {
      vi.resetModules();
      const { exportClinicalReport } = await import("@/lib/exporters/clinicalReportExporter");
      const reportCanvas: CanvasData = {
        nodes: [
          {
            id: "n_unknown",
            type: "female",
            affected: false,
            carrier: false,
            deceased: false,
            proband: false,
            label: "Aunt",
            age: "",
            x: 100,
            y: 100,
            interview: { statusUnknown: true },
            features: [
              { id: "f1", text: "Sensorineural hearing loss", hpoId: "HP:0000407" },
              { id: "f2", text: "Ataxia" },
            ],
          },
        ],
        edges: [],
        annotations: [],
      };
      await exportClinicalReport(GOLDEN_INFO, reportCanvas);
      expect(renderedTexts).toContain("Unknown");
      expect(renderedTexts).not.toContain("Normal");
      expect(renderedTexts).toContain("Sensorineural hearing loss, Ataxia");
    } finally {
      vi.doUnmock("jspdf");
      vi.doUnmock("@/lib/exporters/svgCapture");
      vi.doUnmock("@/lib/exporters/utils");
      vi.resetModules();
    }
  });
});
