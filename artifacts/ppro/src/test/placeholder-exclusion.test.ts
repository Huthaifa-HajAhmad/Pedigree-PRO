import { render, screen } from "@testing-library/react";
import {
  create_pedigree,
  export_pedigree_ppro,
  import_pedigree_native,
  initDb,
  wipe_all_data,
} from "@workspace/browser-backend";
import { computeHash, generateEd25519Keypair, signData } from "@workspace/crypto";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import { SibshipGroup } from "@/features/pedigree-editor/canvas/SibshipGroup";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { ExportModal } from "@/features/pedigree-editor/toolbar/groups/export/ExportModal";
import { exportHaploPainterCSV, exportPED } from "@/lib/export-formats";
import { exportJSON, exportPED as exportDataPED } from "@/lib/exporters/dataExporters";
import { computeLegendItems } from "@/lib/exporters/legend";
import { computeExportViewBox, prepareSvgForExport } from "@/lib/exporters/svgCapture";
import { generateThumbnail } from "@/lib/generate-thumbnail";
import { calculateInbreeding, calculateKinship } from "@/lib/inbreeding";
import { countPlaceholders, stripPlaceholders } from "@/lib/placeholderFilter";
import { computeRisk } from "@/lib/risk-calculator";

function makeRealFamily(): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const nodes: PedigreeNode[] = [
    {
      id: "gf",
      type: "male",
      affected: false,
      carrier: true,
      deceased: false,
      proband: false,
      label: "I:1",
      age: "70",
      x: 100,
      y: 0,
    },
    {
      id: "gm",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "I:2",
      age: "68",
      x: 200,
      y: 0,
    },
    {
      id: "u1",
      type: "male",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "II:1",
      age: "45",
      x: 100,
      y: 120,
    },
    {
      id: "u2",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "II:2",
      age: "43",
      x: 200,
      y: 120,
    },
    {
      id: "father",
      type: "male",
      affected: false,
      carrier: true,
      deceased: false,
      proband: false,
      label: "III:1",
      age: "25",
      x: 100,
      y: 240,
    },
    {
      id: "mother",
      type: "female",
      affected: false,
      carrier: true,
      deceased: false,
      proband: false,
      label: "III:2",
      age: "24",
      x: 200,
      y: 240,
    },
    {
      id: "proband",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: true,
      label: "IV:1",
      age: "2",
      x: 150,
      y: 360,
    },
  ];
  const edges: PedigreeEdge[] = [
    { id: "c0", type: "couple", sourceId: "gf", targetId: "gm" },
    { id: "pc1", type: "parent-child", sourceId: "gf", targetId: "u1" },
    { id: "pc2", type: "parent-child", sourceId: "gm", targetId: "u1" },
    { id: "pc3", type: "parent-child", sourceId: "gf", targetId: "u2" },
    { id: "pc4", type: "parent-child", sourceId: "gm", targetId: "u2" },
    { id: "pc5", type: "parent-child", sourceId: "u1", targetId: "father" },
    { id: "pc6", type: "parent-child", sourceId: "u2", targetId: "mother" },
    { id: "c1", type: "consanguinity", sourceId: "father", targetId: "mother" },
    { id: "pc7", type: "parent-child", sourceId: "father", targetId: "proband" },
    { id: "pc8", type: "parent-child", sourceId: "mother", targetId: "proband" },
  ];
  return { nodes, edges };
}

function withPlaceholders(): { nodes: PedigreeNode[]; edges: PedigreeEdge[] } {
  const real = makeRealFamily();
  const placeholderNodes: PedigreeNode[] = [
    {
      id: "ph_partner",
      type: "unknown",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Placeholder Partner",
      age: "",
      x: -400,
      y: 360,
      isPlaceholder: true,
      interview: { statusUnknown: true },
    },
    {
      id: "ph_gp",
      type: "pregnancy",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Placeholder Pregnancy",
      age: "",
      x: -500,
      y: 0,
      isPlaceholder: true,
      shading: "striped",
    },
  ];
  const placeholderEdges: PedigreeEdge[] = [
    { id: "ph_c", type: "couple", sourceId: "ph_gp", targetId: "gf" },
    { id: "ph_pc", type: "parent-child", sourceId: "ph_partner", targetId: "ph_gp" },
  ];
  return {
    nodes: [...real.nodes, ...placeholderNodes],
    edges: [...real.edges, ...placeholderEdges],
  };
}

describe("Placeholder filtering and exclusion", () => {
  it("stripPlaceholders and countPlaceholders filter placeholder nodes and incident edges", () => {
    const withPh = withPlaceholders();
    expect(countPlaceholders(withPh.nodes)).toBe(2);
    const stripped = stripPlaceholders(withPh.nodes, withPh.edges);
    expect(stripped.nodes).toHaveLength(makeRealFamily().nodes.length);
    expect(stripped.edges).toHaveLength(makeRealFamily().edges.length);
  });

  it("matches inbreeding, risk, PED, HaploPainter, legend, viewBox, and thumbnail with placeholders omitted", () => {
    const real = makeRealFamily();
    const withPh = withPlaceholders();
    const info = { title: "Consang Family", patientId: 1, notes: null };

    expect(calculateInbreeding(withPh.nodes, withPh.edges)).toEqual(calculateInbreeding(real.nodes, real.edges));
    expect(calculateKinship("father", "mother", withPh.nodes, withPh.edges)).toBe(
      calculateKinship("father", "mother", real.nodes, real.edges),
    );
    expect(computeRisk(withPh.nodes, withPh.edges, "proband", "AR")).toEqual(
      computeRisk(real.nodes, real.edges, "proband", "AR"),
    );

    const pedReal = exportPED(info, real).split("\n").slice(2);
    const pedPh = exportPED(info, withPh).split("\n").slice(2);
    expect(pedPh).toEqual(pedReal);

    expect(exportHaploPainterCSV(info, withPh)).toBe(exportHaploPainterCSV(info, real));
    expect(computeLegendItems(withPh)).toEqual(computeLegendItems(real));
    expect(computeExportViewBox(withPh.nodes)).toEqual(computeExportViewBox(real.nodes));
    expect(generateThumbnail(withPh)).toBe(generateThumbnail(real));
  });

  it("strips data-placeholder and data-placeholder-edge in prepareSvgForExport without removing twin boxes", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");

    const realGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    realGroup.setAttribute("id", "node-shape-gf");
    const twinBox = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    twinBox.setAttribute("stroke-dasharray", "4 3");
    realGroup.appendChild(twinBox);

    const phGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    phGroup.setAttribute("id", "node-shape-ph");
    phGroup.setAttribute("data-placeholder", "true");

    const phEdge = document.createElementNS("http://www.w3.org/2000/svg", "g");
    phEdge.setAttribute("data-placeholder-edge", "true");

    const rail = document.createElementNS("http://www.w3.org/2000/svg", "g");
    rail.setAttribute("data-generation-rail", "true");
    const railRect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rail.appendChild(railRect);

    svg.append(realGroup, phGroup, phEdge, rail);

    const real = makeRealFamily();
    const withPh = withPlaceholders();
    const { clone, vb } = prepareSvgForExport(svg, withPh.nodes);

    expect(clone.querySelector("#node-shape-gf")).not.toBeNull();
    expect(clone.querySelector('rect[stroke-dasharray="4 3"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder="true"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder-edge="true"]')).toBeNull();
    expect(vb).toEqual(computeExportViewBox(real.nodes));
  });

  it("renders placeholder nodes with opacity 0.35, data-placeholder, and dash 6 3 and marks connected edges", () => {
    const noop = vi.fn();
    const phNode: PedigreeNode = {
      id: "ph",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Mother",
      age: "",
      x: 0,
      y: 0,
      isPlaceholder: true,
    };
    const realNode: PedigreeNode = {
      id: "real",
      type: "male",
      affected: false,
      carrier: false,
      deceased: false,
      proband: true,
      label: "Proband",
      age: "",
      x: 100,
      y: 120,
    };
    const coupleEdge: PedigreeEdge = { id: "e_c", type: "couple", sourceId: "ph", targetId: "real" };
    const pcEdge: PedigreeEdge = { id: "e_pc", type: "parent-child", sourceId: "ph", targetId: "real" };

    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(NodeShape, {
          node: phNode,
          selected: false,
          isLinkSource: false,
          invalid: false,
          onClick: noop,
          onDragStart: noop,
          onContextMenu: noop,
          onDoubleClick: noop,
        }),
        createElement(EdgeLine, {
          edge: coupleEdge,
          nodes: [phNode, realNode],
          invalid: false,
        }),
        createElement(SibshipGroup, {
          parentIds: ["ph"],
          childIds: ["real"],
          nodes: [phNode, realNode],
          edges: [pcEdge],
          annotations: [],
          invalid: false,
          edgeType: "couple",
        }),
      ),
    );

    const g = container.querySelector('[data-placeholder="true"]');
    expect(g).not.toBeNull();
    expect(g?.getAttribute("opacity")).toBe("0.35");
    const dashedCircle = g?.querySelector('circle[stroke-dasharray="6 3"]');
    expect(dashedCircle).not.toBeNull();

    const phEdges = container.querySelectorAll('[data-placeholder-edge="true"]');
    expect(phEdges.length).toBe(2);
  });

  it("preserves confirmed parent-child descent line in prepareSvgForExport when co-parent is a placeholder", () => {
    const noop = vi.fn();
    const father: PedigreeNode = {
      id: "father",
      type: "male",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Father",
      age: "",
      x: 100,
      y: 0,
      isPlaceholder: true,
    };
    const mother: PedigreeNode = {
      id: "mother",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Mother",
      age: "45",
      x: 200,
      y: 0,
    };
    const proband: PedigreeNode = {
      id: "proband",
      type: "female",
      affected: true,
      carrier: false,
      deceased: false,
      proband: true,
      label: "Proband",
      age: "12",
      x: 150,
      y: 120,
    };
    const nodes = [father, mother, proband];
    const coupleEdge: PedigreeEdge = { id: "e_c", type: "couple", sourceId: "father", targetId: "mother" };
    const pc1: PedigreeEdge = { id: "e_pc1", type: "parent-child", sourceId: "father", targetId: "proband" };
    const pc2: PedigreeEdge = { id: "e_pc2", type: "parent-child", sourceId: "mother", targetId: "proband" };
    const edges = [coupleEdge, pc1, pc2];

    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(EdgeLine, { edge: coupleEdge, nodes, invalid: false }),
        createElement(
          "g",
          { id: "sibship-wrapper" },
          createElement(SibshipGroup, {
            parentIds: ["father", "mother"],
            childIds: ["proband"],
            nodes,
            edges,
            annotations: [],
            invalid: false,
            edgeType: "couple",
          }),
        ),
        ...nodes.map((node) =>
          createElement(NodeShape, {
            key: node.id,
            node,
            selected: false,
            isLinkSource: false,
            invalid: false,
            onClick: noop,
            onDragStart: noop,
            onContextMenu: noop,
            onDoubleClick: noop,
          }),
        ),
      ),
    );

    const svgEl = container.querySelector("svg") as SVGSVGElement;
    // Before export: placeholder node and couple bar are faint/marked; confirmed descent path is not
    const sibPathBefore = svgEl.querySelector("#sibship-wrapper path");
    expect(sibPathBefore).not.toBeNull();
    expect(sibPathBefore?.getAttribute("data-placeholder-edge")).toBeNull();
    expect(sibPathBefore?.getAttribute("opacity")).toBeNull();
    // On screen both parents are drawn, so the line drops straight from the middle of the couple
    const dBefore = sibPathBefore?.getAttribute("d") ?? "";
    expect(dBefore).toContain("M 150 0");
    expect(dBefore).not.toContain("200");

    const { clone } = prepareSvgForExport(svgEl, nodes);
    expect(clone.querySelector('[data-placeholder="true"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder-edge="true"]')).toBeNull();
    // Confirmed mother, confirmed proband, and their parent-child descent line survive export
    expect(clone.querySelector("#node-shape-mother")).not.toBeNull();
    expect(clone.querySelector("#node-shape-proband")).not.toBeNull();
    const exportedPaths = clone.querySelectorAll("#sibship-wrapper path");
    expect(exportedPaths.length).toBeGreaterThan(0);
    // Descent starts from confirmed mother (x=200), not empty couple midpoint (x=150)
    const dAttr = exportedPaths[0]?.getAttribute("d") ?? "";
    expect(dAttr).toContain("M 200 ");
    expect(dAttr).toContain("L 150 ");
  });

  it("keeps confirmed sibship bar and strips placeholder child segment in mixed parents + mixed children", () => {
    const father: PedigreeNode = {
      id: "father",
      type: "male",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Father",
      age: "",
      x: 100,
      y: 0,
      isPlaceholder: true,
    };
    const mother: PedigreeNode = {
      id: "mother",
      type: "female",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Mother",
      age: "45",
      x: 200,
      y: 0,
    };
    const c1: PedigreeNode = {
      id: "c1",
      type: "female",
      affected: true,
      carrier: false,
      deceased: false,
      proband: true,
      label: "Proband",
      age: "12",
      x: 120,
      y: 120,
    };
    const c2: PedigreeNode = {
      id: "c2",
      type: "male",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Brother",
      age: "10",
      x: 220,
      y: 120,
    };
    const cPh: PedigreeNode = {
      id: "cPh",
      type: "unknown",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "Unasked",
      age: "",
      x: 320,
      y: 120,
      isPlaceholder: true,
    };
    const nodes = [father, mother, c1, c2, cPh];
    const edges: PedigreeEdge[] = [
      { id: "c", type: "couple", sourceId: "father", targetId: "mother" },
      { id: "p1", type: "parent-child", sourceId: "father", targetId: "c1" },
      { id: "p2", type: "parent-child", sourceId: "mother", targetId: "c1" },
      { id: "p3", type: "parent-child", sourceId: "father", targetId: "c2" },
      { id: "p4", type: "parent-child", sourceId: "mother", targetId: "c2" },
      { id: "p5", type: "parent-child", sourceId: "father", targetId: "cPh" },
      { id: "p6", type: "parent-child", sourceId: "mother", targetId: "cPh" },
    ];

    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(
          "g",
          { id: "sibship-wrapper" },
          createElement(SibshipGroup, {
            parentIds: ["father", "mother"],
            childIds: ["c1", "c2", "cPh"],
            nodes,
            edges,
            annotations: [],
            invalid: false,
            edgeType: "couple",
          }),
        ),
      ),
    );

    const svgEl = container.querySelector("svg") as SVGSVGElement;
    const rawPaths = svgEl.querySelectorAll("#sibship-wrapper path");
    expect(rawPaths).toHaveLength(2);
    expect(rawPaths[0]?.getAttribute("data-placeholder-edge")).toBeNull();
    expect(rawPaths[1]?.getAttribute("data-placeholder-edge")).toBe("true");
    expect(rawPaths[1]?.getAttribute("opacity")).toBe("0.35");

    const { clone } = prepareSvgForExport(svgEl, nodes);
    const exportedPaths = clone.querySelectorAll("#sibship-wrapper path");
    expect(exportedPaths).toHaveLength(1);
    const dAttr = exportedPaths[0]?.getAttribute("d") ?? "";
    expect(dAttr).toContain("M 200 ");
    expect(dAttr).toContain("M 120 ");
    expect(dAttr).toContain("M 220 ");
    expect(dAttr).not.toContain("320");
  });

  it("drops straight from the couple to the sibling bar when only one sibling is recorded", () => {
    const person = (id: string, x: number, y: number, isPlaceholder: boolean): PedigreeNode => ({
      id,
      type: "unknown",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "",
      age: "",
      x,
      y,
      isPlaceholder,
    });
    const nodes = [
      person("father", 100, 0, false),
      person("mother", 200, 0, false),
      person("recorded", 100, 160, false),
      person("unasked", 200, 160, true),
    ];
    const edges: PedigreeEdge[] = [
      { id: "c", type: "couple", sourceId: "father", targetId: "mother" },
      ...["recorded", "unasked"].flatMap((child) =>
        ["father", "mother"].map((parent) => ({
          id: `${parent}-${child}`,
          type: "parent-child" as const,
          sourceId: parent,
          targetId: child,
        })),
      ),
    ];
    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(SibshipGroup, {
          parentIds: ["father", "mother"],
          childIds: ["recorded", "unasked"],
          nodes,
          edges,
          annotations: [],
          invalid: false,
          edgeType: "couple",
        }),
      ),
    );
    const svgEl = container.querySelector("svg") as SVGSVGElement;
    const d = svgEl.querySelector("path")?.getAttribute("d") ?? "";
    // One vertical line from the couple ends exactly on the horizontal bar, with no step in between
    const barY = /M 150 0 L 150 (\S+)/.exec(d)?.[1];
    expect(barY).toBeDefined();
    expect(d).toContain(`M 100 ${barY} L 150 ${barY}`);

    // The export has no unasked sibling, so its line must still reach the recorded one
    const exported = prepareSvgForExport(svgEl, nodes).clone.querySelectorAll("path");
    expect(exported).toHaveLength(1);
    expect(exported[0]?.getAttribute("d")).not.toContain("200");
    expect(exported[0]?.hasAttribute("data-export-d")).toBe(false);
  });

  it("exports no line towards an unasked twin, also when the lines are clickable", () => {
    const person = (id: string, x: number, y: number, isPlaceholder = false) =>
      ({ id, type: "male", label: "", age: "", x, y, isPlaceholder }) as PedigreeNode;
    const nodes = [
      person("father", 100, 0),
      person("mother", 200, 0),
      person("twinA", 100, 160),
      person("twinB", 320, 160, true),
    ];
    const edges = ["twinA", "twinB"].flatMap((child) =>
      ["father", "mother"].map((parent) => ({
        id: `${parent}-${child}`,
        type: "parent-child" as const,
        sourceId: parent,
        targetId: child,
        twinGroup: "t1",
        twinType: "m" as const,
      })),
    );
    const { container } = render(
      createElement(
        "svg",
        null,
        createElement(SibshipGroup, {
          parentIds: ["father", "mother"],
          childIds: ["twinA", "twinB"],
          nodes,
          edges,
          annotations: [],
          invalid: false,
          edgeType: "couple",
          onDoubleClick: vi.fn(),
        }),
      ),
    );
    const { clone } = prepareSvgForExport(container.querySelector("svg"), nodes);
    const paths = [...clone.querySelectorAll("path")];
    // The visible line and the wider invisible one that catches clicks
    expect(paths).toHaveLength(2);
    for (const path of paths) {
      const xs = [...(path.getAttribute("d") ?? "").matchAll(/[ML] (\S+) /g)].map((m) => Number(m[1]));
      expect(Math.min(...xs)).toBe(100);
      expect(Math.max(...xs)).toBe(150);
      expect(path.hasAttribute("data-export-d")).toBe(false);
    }
  });

  it("excludes placeholders from exportJSON and dataExporters.exportPED", async () => {
    const withPh = withPlaceholders();
    const leafPlaceholderChild: PedigreeNode = {
      id: "ph_child",
      type: "unknown",
      affected: false,
      carrier: false,
      deceased: false,
      proband: false,
      label: "PH Child",
      age: "",
      x: -200,
      y: 240,
      isPlaceholder: true,
    };
    const nodes = [...withPh.nodes, leafPlaceholderChild];
    const edges: PedigreeEdge[] = [
      ...withPh.edges,
      { id: "ph_child_pc", type: "parent-child", sourceId: "gf", targetId: "ph_child" },
    ];
    const annotations = [
      { id: "a_real", nodeId: "proband", text: "Keep", color: "#000", fontSize: 12, position: "below" as const },
      { id: "a_ph", nodeId: "ph_partner", text: "Drop", color: "#000", fontSize: 12, position: "below" as const },
    ];

    const capturedBlobs: Blob[] = [];
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    URL.createObjectURL = vi.fn((blob: Blob) => {
      capturedBlobs.push(blob);
      return "blob:test-url";
    });
    URL.revokeObjectURL = vi.fn();

    try {
      await exportJSON({ title: "PhTest", patientId: 1, notes: null }, { nodes, edges, annotations });
      const jsonText = await capturedBlobs[0]!.text();
      const parsed = JSON.parse(jsonText);
      expect(parsed.canvas.nodes.map((n: PedigreeNode) => n.id)).not.toContain("ph_partner");
      expect(parsed.canvas.nodes.map((n: PedigreeNode) => n.id)).not.toContain("ph_gp");
      expect(parsed.canvas.nodes.map((n: PedigreeNode) => n.id)).not.toContain("ph_child");
      expect(parsed.canvas.nodes).toHaveLength(makeRealFamily().nodes.length);
      expect(parsed.canvas.edges).toHaveLength(makeRealFamily().edges.length);
      expect(parsed.canvas.annotations.map((a: { id: string }) => a.id)).toEqual(["a_real"]);

      await exportDataPED({ title: "PhTest", patientId: 1, notes: null }, { nodes, edges });
      const pedText = await capturedBlobs[1]!.text();
      const pedLines = pedText.trim().split("\n");
      expect(pedLines).toHaveLength(makeRealFamily().nodes.length);
      expect(pedText).not.toContain("ph_partner");
      expect(pedText).not.toContain("ph_gp");
      expect(pedText).not.toContain("ph_child");
      const gfLine = pedLines.find((l) => l.includes("\tgf\t"));
      expect(gfLine).toBe("PhTest\tgf\t0\t0\t1\t1");
    } finally {
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
      clickSpy.mockRestore();
    }
  });

  it("excludes placeholders from exportPPTX", async () => {
    const addedTexts: string[] = [];
    let shapeCount = 0;
    vi.doMock("pptxgenjs", () => ({
      default: class MockPptx {
        ShapeType = { rect: "rect", ellipse: "ellipse", diamond: "diamond", triangle: "triangle", line: "line" };
        addSlide() {
          return {
            background: {},
            addShape() {
              shapeCount++;
            },
            addText(txt: string | Array<{ text: string }>) {
              if (Array.isArray(txt)) addedTexts.push(...txt.map((r) => r.text));
              else addedTexts.push(txt);
            },
          };
        }
        async write() {
          return new Blob(["pptx"]);
        }
      },
    }));
    vi.doMock("@/lib/exporters/utils", async (importOriginal) => ({
      ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
      triggerDownload: vi.fn(async () => {}),
    }));

    try {
      vi.resetModules();
      const { exportPPTX } = await import("@/lib/exporters/pptxExporter");
      const real = makeRealFamily();
      const withPh = withPlaceholders();

      await exportPPTX({ title: "PPTX Real" }, real);
      const realShapeCount = shapeCount;

      shapeCount = 0;
      addedTexts.length = 0;
      await exportPPTX({ title: "PPTX Ph" }, withPh);
      expect(shapeCount).toBe(realShapeCount);
      expect(addedTexts).not.toContain("Placeholder Partner");
      expect(addedTexts).not.toContain("Placeholder Pregnancy");
    } finally {
      vi.doUnmock("pptxgenjs");
      vi.doUnmock("@/lib/exporters/utils");
      vi.resetModules();
    }
  });

  it("excludes placeholders from exportClinicalReport image capture and roster", async () => {
    const renderedTexts: string[] = [];
    const capturedNodeIds: string[][] = [];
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
      capturePedigreeImage: async (nodes: PedigreeNode[]) => {
        capturedNodeIds.push(nodes.map((n) => n.id));
        return { dataUrl: "data:image/png;base64,", vb: { x: 0, y: 0, w: 600, h: 400 } };
      },
    }));
    vi.doMock("@/lib/exporters/utils", async (importOriginal) => ({
      ...(await importOriginal<typeof import("@/lib/exporters/utils")>()),
      triggerDownload: vi.fn(async () => {}),
    }));

    try {
      vi.resetModules();
      const { exportClinicalReport } = await import("@/lib/exporters/clinicalReportExporter");
      const withPh = withPlaceholders();
      withPh.nodes.push({
        id: "ph_clinical",
        type: "male",
        affected: true,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Placeholder Excluded",
        age: "",
        notes: "Should not appear in report",
        x: -600,
        y: 0,
        isPlaceholder: true,
        interview: { statusUnknown: true },
      });

      await exportClinicalReport({ title: "Report Ph", patientId: 1, notes: null }, withPh);
      expect(capturedNodeIds).toHaveLength(1);
      expect(capturedNodeIds[0]).not.toContain("ph_partner");
      expect(capturedNodeIds[0]).not.toContain("ph_gp");
      expect(capturedNodeIds[0]).not.toContain("ph_clinical");
      expect(renderedTexts.join(" ")).not.toContain("Placeholder Excluded");
      expect(renderedTexts.join(" ")).not.toContain("Should not appear in report");
    } finally {
      vi.doUnmock("jspdf");
      vi.doUnmock("@/lib/exporters/svgCapture");
      vi.doUnmock("@/lib/exporters/utils");
      vi.resetModules();
    }
  });

  it("retains placeholders across signed .ppro export and import round-trip", async () => {
    await wipe_all_data();
    await initDb();
    const keypair = await generateEd25519Keypair();
    const withPh = withPlaceholders();
    const canvasJson = JSON.stringify(withPh);
    const canvasHash = computeHash(canvasJson);
    const signature = await signData(canvasHash, keypair.privateKey);

    const created = create_pedigree({
      title: "PPRO Placeholders",
      canvas_data: canvasJson,
      creator_key: keypair.publicKey,
      creator_signature: signature,
    });

    const pproJson = export_pedigree_ppro({
      pedigree_id: created.id,
      exporter_key: keypair.publicKey,
    });
    const parsed = JSON.parse(pproJson);
    expect(parsed.pedigree.canvas_hash).toBe(canvasHash);
    expect(parsed.pedigree.canvas_data.nodes).toHaveLength(withPh.nodes.length);
    expect(parsed.pedigree.canvas_data.nodes.filter((n: PedigreeNode) => n.isPlaceholder)).toHaveLength(2);
    expect(parsed.pedigree.canvas_data.edges).toHaveLength(withPh.edges.length);

    const imported = await import_pedigree_native({ path: pproJson });
    const restored = JSON.parse(imported.canvas_data!);
    expect(imported.creator_signature).toBe(signature);
    expect(restored.nodes.filter((n: PedigreeNode) => n.isPlaceholder)).toHaveLength(2);
    expect(restored.edges).toHaveLength(withPh.edges.length);
  });

  it("shows placeholder exclusion notice and filtered counts in ExportModal", () => {
    const withPh = withPlaceholders();
    const noop = vi.fn();
    render(
      createElement(ExportModal, {
        open: true,
        onOpenChange: noop,
        exportingFormat: null,
        handleExportReport: noop,
        handleExportPDF: noop,
        handleExportPPTX: noop,
        handleExportPNG: noop,
        handleExportSVG: noop,
        handleExportPPRO: noop,
        handleExportJSON: noop,
        handleExportPED: noop,
        pedigreeTitle: "Test Pedigree",
        canvasNodes: withPh.nodes,
        canvasEdges: withPh.edges,
      }),
    );

    expect(screen.getByText(/2 unasked placeholders excluded from non-\.ppro exports/i)).toBeTruthy();
    const individualsRow = screen.getByText("Individuals").closest("div");
    expect(individualsRow?.textContent).toContain("7");
    expect(individualsRow?.textContent).not.toContain("9");
    const relationshipsRow = screen.getByText("Relationships").closest("div");
    expect(relationshipsRow?.textContent).toContain("10");
    expect(relationshipsRow?.textContent).not.toContain("12");
  });
});
