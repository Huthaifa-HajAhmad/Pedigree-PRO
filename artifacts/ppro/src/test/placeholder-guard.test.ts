import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { CanvasData, PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { ExportModal } from "@/features/pedigree-editor/toolbar/groups/export/ExportModal";
import { exportHaploPainterCSV, exportPED } from "@/lib/export-formats";
import { computeExportViewBox, prepareSvgForExport } from "@/lib/exporters/svgCapture";
import { generateThumbnail } from "@/lib/generate-thumbnail";
import { calculateInbreeding, calculateKinship } from "@/lib/inbreeding";
import { countPlaceholders, stripPlaceholders } from "@/lib/placeholderFilter";
import { computeRisk } from "@/lib/risk-calculator";

function makeNode(
  id: string,
  type: PedigreeNode["type"],
  x: number,
  y: number,
  overrides: Partial<PedigreeNode> = {},
): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: id,
    age: "",
    x,
    y,
    ...overrides,
  };
}

/**
 * Builds a 4-generation first-cousin consanguinity pedigree where the shared
 * grandparent couple (`gf`, `gm`) can optionally be flagged `isPlaceholder: true`.
 */
function makeFirstCousinFamily(grandparentsArePlaceholders: boolean): CanvasData {
  const gpOverrides: Partial<PedigreeNode> = grandparentsArePlaceholders ? { isPlaceholder: true } : {};
  const nodes: PedigreeNode[] = [
    makeNode("gf", "male", 200, 0, { label: "I:1", ...gpOverrides }),
    makeNode("gm", "female", 300, 0, { label: "I:2", ...gpOverrides }),
    makeNode("u1", "male", 150, 120, { label: "II:1", age: "52" }),
    makeNode("u1s", "female", 50, 120, { label: "II:0", age: "50" }),
    makeNode("u2", "female", 350, 120, { label: "II:2", age: "49" }),
    makeNode("u2s", "male", 450, 120, { label: "II:3", age: "51" }),
    makeNode("c1", "male", 150, 240, { label: "III:1", age: "28", carrier: true }),
    makeNode("c2", "female", 350, 240, { label: "III:2", age: "26", carrier: true }),
    makeNode("gc", "female", 250, 360, { label: "IV:1", age: "3", proband: true, affected: true }),
  ];
  const edges: PedigreeEdge[] = [
    { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
    { id: "pc_gf_u1", type: "parent-child", sourceId: "gf", targetId: "u1" },
    { id: "pc_gm_u1", type: "parent-child", sourceId: "gm", targetId: "u1" },
    { id: "pc_gf_u2", type: "parent-child", sourceId: "gf", targetId: "u2" },
    { id: "pc_gm_u2", type: "parent-child", sourceId: "gm", targetId: "u2" },
    { id: "c_u1", type: "couple", sourceId: "u1s", targetId: "u1" },
    { id: "pc_u1_c1", type: "parent-child", sourceId: "u1", targetId: "c1" },
    { id: "pc_u1s_c1", type: "parent-child", sourceId: "u1s", targetId: "c1" },
    { id: "c_u2", type: "couple", sourceId: "u2", targetId: "u2s" },
    { id: "pc_u2_c2", type: "parent-child", sourceId: "u2", targetId: "c2" },
    { id: "pc_u2s_c2", type: "parent-child", sourceId: "u2s", targetId: "c2" },
    { id: "c_cousins", type: "consanguinity", sourceId: "c1", targetId: "c2" },
    { id: "pc_c1_gc", type: "parent-child", sourceId: "c1", targetId: "gc" },
    { id: "pc_c2_gc", type: "parent-child", sourceId: "c2", targetId: "gc" },
  ];
  return { nodes, edges, annotations: [] };
}

describe("Placeholder safety guard (placeholders with confirmed descendants count as real)", () => {
  it("preserves F = 1/16 inbreeding and matching risk when a placeholder grandparent couple links confirmed first cousins", () => {
    const withPlaceholderGps = makeFirstCousinFamily(true);
    const allReal = makeFirstCousinFamily(false);

    const inbreedingWithPh = calculateInbreeding(withPlaceholderGps.nodes, withPlaceholderGps.edges);
    const inbreedingReal = calculateInbreeding(allReal.nodes, allReal.edges);

    expect(inbreedingWithPh).toEqual(inbreedingReal);
    const childF = inbreedingWithPh.find((r) => r.nodeId === "gc");
    expect(childF?.fValue).toBeCloseTo(1 / 16, 10);
    expect(calculateKinship("c1", "c2", withPlaceholderGps.nodes, withPlaceholderGps.edges)).toBeCloseTo(1 / 16, 10);

    expect(computeRisk(withPlaceholderGps.nodes, withPlaceholderGps.edges, "gc", "AR")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "AR"),
    );
    expect(computeRisk(withPlaceholderGps.nodes, withPlaceholderGps.edges, "gc", "AD")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "AD"),
    );
    expect(computeRisk(withPlaceholderGps.nodes, withPlaceholderGps.edges, "gc", "XLR")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "XLR"),
    );

    // Raw isPlaceholder flag must not be mutated at read time.
    expect(withPlaceholderGps.nodes.find((n) => n.id === "gf")?.isPlaceholder).toBe(true);
    expect(withPlaceholderGps.nodes.find((n) => n.id === "gm")?.isPlaceholder).toBe(true);
  });

  it("still excludes leaf-side placeholders with no confirmed descendants", () => {
    const base = makeFirstCousinFamily(false);
    const leafChild = makeNode("ph_leaf_child", "unknown", 550, 240, { isPlaceholder: true });
    const leafPartner = makeNode("ph_partner", "unknown", 550, 120, { isPlaceholder: true });
    const phChainTop = makeNode("ph_chain_top", "male", -200, 0, { isPlaceholder: true });
    const phChainLeaf = makeNode("ph_chain_leaf", "female", -200, 120, { isPlaceholder: true });

    const nodes = [...base.nodes, leafChild, leafPartner, phChainTop, phChainLeaf];
    const edges: PedigreeEdge[] = [
      ...base.edges,
      { id: "e_leaf_child", type: "parent-child", sourceId: "u2", targetId: "ph_leaf_child" },
      { id: "e_leaf_partner", type: "couple", sourceId: "u2s", targetId: "ph_partner" },
      { id: "e_ph_chain", type: "parent-child", sourceId: "ph_chain_top", targetId: "ph_chain_leaf" },
    ];

    const stripped = stripPlaceholders(nodes, edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(base.nodes.map((n) => n.id));
    expect(stripped.edges.map((e) => e.id)).toEqual(base.edges.map((e) => e.id));
    expect(countPlaceholders(nodes, edges)).toBe(4);
  });

  it("treats mixed placeholder grandfather with confirmed child as real in stripPlaceholders, rendering, and prepareSvgForExport", () => {
    const gf = makeNode("gf", "male", 100, 0, { label: "I:1", isPlaceholder: true });
    const gm = makeNode("gm", "female", 200, 0, { label: "I:2", isPlaceholder: true });
    const child = makeNode("child", "female", 150, 120, { label: "II:1", proband: true });
    const phLeaf = makeNode("ph_leaf", "unknown", 300, 120, { label: "Unasked", isPlaceholder: true });

    const nodes = [gf, gm, child, phLeaf];
    const edges: PedigreeEdge[] = [
      { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
      { id: "pc_gf_child", type: "parent-child", sourceId: "gf", targetId: "child" },
      { id: "pc_gf_leaf", type: "parent-child", sourceId: "gf", targetId: "ph_leaf" },
    ];

    // 1. stripPlaceholders keeps gf (confirmed child) and drops gm (no parent-child descendants) and phLeaf (leaf placeholder).
    const stripped = stripPlaceholders(nodes, edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["gf", "child"]);
    expect(stripped.edges.map((e) => e.id)).toEqual(["pc_gf_child"]);
    expect(gf.isPlaceholder).toBe(true);

    // 2. Renderer draws gf without data-placeholder or faint opacity, while keeping phLeaf and gm as placeholders.
    const { container } = render(createElement(ReadOnlyCanvas, { canvas: { nodes, edges, annotations: [] } }));
    const svgEl = container.querySelector("svg") as SVGSVGElement;
    expect(svgEl).not.toBeNull();

    const gfEl = svgEl.querySelector("#node-shape-gf");
    expect(gfEl).not.toBeNull();
    expect(gfEl?.getAttribute("data-placeholder")).toBeNull();
    expect(gfEl?.getAttribute("opacity")).toBeNull();
    expect(gfEl?.querySelector('rect[stroke-dasharray="6 3"]')).toBeNull();

    const gmEl = svgEl.querySelector("#node-shape-gm");
    expect(gmEl?.getAttribute("data-placeholder")).toBe("true");
    expect(gmEl?.getAttribute("opacity")).toBe("0.35");

    const phLeafEl = svgEl.querySelector("#node-shape-ph_leaf");
    expect(phLeafEl?.getAttribute("data-placeholder")).toBe("true");
    expect(phLeafEl?.getAttribute("opacity")).toBe("0.35");

    // 3. prepareSvgForExport keeps gf and child (and their descent line), and strips gm and phLeaf.
    const { clone, vb } = prepareSvgForExport(svgEl, nodes, { edges });
    expect(clone.querySelector("#node-shape-gf")).not.toBeNull();
    expect(clone.querySelector("#node-shape-child")).not.toBeNull();
    expect(clone.querySelector("#node-shape-gm")).toBeNull();
    expect(clone.querySelector("#node-shape-ph_leaf")).toBeNull();
    expect(clone.querySelector('[data-placeholder="true"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder-edge="true"]')).toBeNull();
    expect(vb).toEqual(
      computeExportViewBox(
        [gf, child],
        [{ id: "pc_gf_child", type: "parent-child", sourceId: "gf", targetId: "child" }],
      ),
    );

    // Calling prepareSvgForExport without edges still preserves gf because the SVG DOM has no data-placeholder on it.
    const { clone: cloneNoEdges, vb: vbNoEdges } = prepareSvgForExport(svgEl, nodes);
    expect(cloneNoEdges.querySelector("#node-shape-gf")).not.toBeNull();
    expect(cloneNoEdges.querySelector("#node-shape-ph_leaf")).toBeNull();
    expect(vbNoEdges).toEqual(vb);
  });

  it("handles multi-hop ancestor placeholders, placeholder cycles, exports, and ExportModal notice accurately", () => {
    const ggp = makeNode("ggp", "male", 100, -120, { label: "Ggp", isPlaceholder: true });
    const gp = makeNode("gp", "male", 100, 0, { label: "Gp", isPlaceholder: true });
    const confirmed = makeNode("confirmed", "female", 100, 120, { label: "Proband", proband: true });
    const cycA = makeNode("cyc_a", "male", 400, 0, { isPlaceholder: true });
    const cycB = makeNode("cyc_b", "female", 500, 0, { isPlaceholder: true });
    const leaf = makeNode("leaf", "unknown", 250, 120, { isPlaceholder: true });

    const nodes = [ggp, gp, confirmed, cycA, cycB, leaf];
    const edges: PedigreeEdge[] = [
      { id: "e1", type: "parent-child", sourceId: "ggp", targetId: "gp" },
      { id: "e2", type: "parent-child", sourceId: "gp", targetId: "confirmed" },
      { id: "e_cyc1", type: "parent-child", sourceId: "cyc_a", targetId: "cyc_b" },
      { id: "e_cyc2", type: "parent-child", sourceId: "cyc_b", targetId: "cyc_a" },
      { id: "e_leaf", type: "parent-child", sourceId: "gp", targetId: "leaf" },
    ];

    const stripped = stripPlaceholders(nodes, edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["ggp", "gp", "confirmed"]);
    expect(stripped.edges.map((e) => e.id)).toEqual(["e1", "e2"]);

    const info = { title: "GuardFamily", patientId: 1, notes: null };
    const realCanvas: CanvasData = {
      nodes: [{ ...ggp, isPlaceholder: false }, { ...gp, isPlaceholder: false }, confirmed],
      edges: [
        { id: "e1", type: "parent-child", sourceId: "ggp", targetId: "gp" },
        { id: "e2", type: "parent-child", sourceId: "gp", targetId: "confirmed" },
      ],
      annotations: [],
    };
    expect(exportPED(info, { nodes, edges }).split("\n").slice(2)).toEqual(
      exportPED(info, realCanvas).split("\n").slice(2),
    );
    expect(exportHaploPainterCSV(info, { nodes, edges })).toBe(exportHaploPainterCSV(info, realCanvas));
    expect(generateThumbnail({ nodes, edges })).toBe(generateThumbnail(realCanvas));

    const noop = () => {};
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
        pedigreeTitle: "GuardFamily",
        canvasNodes: nodes,
        canvasEdges: edges,
      }),
    );

    // Only cyc_a, cyc_b, and leaf (3 effective placeholders) are excluded; ggp and gp count as real.
    expect(screen.getByText(/3 unasked placeholders excluded from non-\.ppro exports/i)).toBeTruthy();
  });
});
