import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { EdgeLine } from "@/features/pedigree-editor/canvas/EdgeLine";
import { NodeShape } from "@/features/pedigree-editor/canvas/NodeShape";
import { SibshipGroup } from "@/features/pedigree-editor/canvas/SibshipGroup";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { ExportModal } from "@/features/pedigree-editor/toolbar/groups/export/ExportModal";
import { exportHaploPainterCSV, exportPED } from "@/lib/export-formats";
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
