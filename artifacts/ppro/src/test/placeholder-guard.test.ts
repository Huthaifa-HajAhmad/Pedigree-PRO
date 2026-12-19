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
 * Builds the default 3-generation base family: confirmed proband below
 * placeholder parents (`father`, `mother`) and 4 placeholder grandparents.
 */
function makeBaseFamily(extraConfirmedSibling = false): CanvasData {
  const nodes: PedigreeNode[] = [
    makeNode("pgf", "male", 50, 0, { label: "I:1", isPlaceholder: true }),
    makeNode("pgm", "female", 150, 0, { label: "I:2", isPlaceholder: true }),
    makeNode("mgf", "male", 250, 0, { label: "I:3", isPlaceholder: true }),
    makeNode("mgm", "female", 350, 0, { label: "I:4", isPlaceholder: true }),
    makeNode("father", "male", 100, 120, { label: "II:1", isPlaceholder: true }),
    makeNode("mother", "female", 300, 120, { label: "II:2", isPlaceholder: true }),
    makeNode("proband", "female", 200, 240, { label: "III:1", proband: true, affected: true }),
  ];
  const edges: PedigreeEdge[] = [
    { id: "c_pgp", type: "couple", sourceId: "pgf", targetId: "pgm" },
    { id: "c_mgp", type: "couple", sourceId: "mgf", targetId: "mgm" },
    { id: "pc_pgf_f", type: "parent-child", sourceId: "pgf", targetId: "father" },
    { id: "pc_pgm_f", type: "parent-child", sourceId: "pgm", targetId: "father" },
    { id: "pc_mgf_m", type: "parent-child", sourceId: "mgf", targetId: "mother" },
    { id: "pc_mgm_m", type: "parent-child", sourceId: "mgm", targetId: "mother" },
    { id: "c_parents", type: "couple", sourceId: "father", targetId: "mother" },
    { id: "pc_f_p", type: "parent-child", sourceId: "father", targetId: "proband" },
    { id: "pc_m_p", type: "parent-child", sourceId: "mother", targetId: "proband" },
  ];
  if (extraConfirmedSibling) {
    nodes.push(makeNode("sibling", "male", 300, 240, { label: "III:2", age: "22" }));
    edges.push(
      { id: "pc_f_s", type: "parent-child", sourceId: "father", targetId: "sibling" },
      { id: "pc_m_s", type: "parent-child", sourceId: "mother", targetId: "sibling" },
    );
  }
  return { nodes, edges, annotations: [] };
}

/**
 * Builds a 4-generation first-cousin consanguinity pedigree where the shared
 * grandparent couple (`gf`, `gm`) and linking parents (`u1`, `u2`) can
 * optionally be flagged `isPlaceholder: true`.
 */
function makeFirstCousinFamily(ancestorsArePlaceholders: boolean): CanvasData {
  const phOverrides: Partial<PedigreeNode> = ancestorsArePlaceholders ? { isPlaceholder: true } : {};
  const nodes: PedigreeNode[] = [
    makeNode("gf", "male", 200, 0, { label: "I:1", ...phOverrides }),
    makeNode("gm", "female", 300, 0, { label: "I:2", ...phOverrides }),
    makeNode("u1", "male", 150, 120, { label: "II:1", ...phOverrides }),
    makeNode("u1s", "female", 50, 120, { label: "II:0", age: "50" }),
    makeNode("u2", "female", 350, 120, { label: "II:2", ...phOverrides }),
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

describe("Placeholder safety guard (joining & path placeholders count as real)", () => {
  it("excludes all 6 base-family placeholders above a single confirmed proband", () => {
    const base = makeBaseFamily(false);
    expect(countPlaceholders(base.nodes, base.edges)).toBe(6);

    const stripped = stripPlaceholders(base.nodes, base.edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["proband"]);
    expect(stripped.edges).toEqual([]);

    const { container } = render(createElement(ReadOnlyCanvas, { canvas: base }));
    const svgEl = container.querySelector("svg") as SVGSVGElement;
    expect(svgEl).not.toBeNull();

    for (const phId of ["pgf", "pgm", "mgf", "mgm", "father", "mother"]) {
      const el = svgEl.querySelector(`#node-shape-${phId}`);
      expect(el?.getAttribute("data-placeholder")).toBe("true");
      expect(el?.getAttribute("opacity")).toBe("0.35");
    }
    const probandEl = svgEl.querySelector("#node-shape-proband");
    expect(probandEl?.getAttribute("data-placeholder")).toBeNull();

    const { clone, vb } = prepareSvgForExport(svgEl, base.nodes, { edges: base.edges });
    expect(clone.querySelector("#node-shape-proband")).not.toBeNull();
    for (const phId of ["pgf", "pgm", "mgf", "mgm", "father", "mother"]) {
      expect(clone.querySelector(`#node-shape-${phId}`)).toBeNull();
    }
    expect(clone.querySelector('[data-placeholder="true"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder-edge="true"]')).toBeNull();
    expect(vb).toEqual(computeExportViewBox([base.nodes.find((n) => n.id === "proband")!], []));
  });

  it("treats placeholder parents joining confirmed siblings as real while keeping grandparents as placeholders", () => {
    const fam = makeBaseFamily(true);
    expect(countPlaceholders(fam.nodes, fam.edges)).toBe(4);

    const stripped = stripPlaceholders(fam.nodes, fam.edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["father", "mother", "proband", "sibling"]);
    expect(stripped.edges.map((e) => e.id)).toEqual(["c_parents", "pc_f_p", "pc_m_p", "pc_f_s", "pc_m_s"]);

    const { container } = render(createElement(ReadOnlyCanvas, { canvas: fam }));
    const svgEl = container.querySelector("svg") as SVGSVGElement;
    for (const realId of ["father", "mother", "proband", "sibling"]) {
      expect(svgEl.querySelector(`#node-shape-${realId}`)?.getAttribute("data-placeholder")).toBeNull();
    }
    for (const phId of ["pgf", "pgm", "mgf", "mgm"]) {
      expect(svgEl.querySelector(`#node-shape-${phId}`)?.getAttribute("data-placeholder")).toBe("true");
    }
  });

  it("preserves F = 1/16 inbreeding and matching risk when placeholder grandparents and placeholder parents link confirmed first cousins", () => {
    const withPlaceholderAncestors = makeFirstCousinFamily(true);
    const allReal = makeFirstCousinFamily(false);

    expect(countPlaceholders(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges)).toBe(0);
    expect(stripPlaceholders(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges).nodes.length).toBe(
      allReal.nodes.length,
    );

    const inbreedingWithPh = calculateInbreeding(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges);
    const inbreedingReal = calculateInbreeding(allReal.nodes, allReal.edges);

    expect(inbreedingWithPh).toEqual(inbreedingReal);
    const childF = inbreedingWithPh.find((r) => r.nodeId === "gc");
    expect(childF?.fValue).toBeCloseTo(1 / 16, 10);
    expect(calculateKinship("c1", "c2", withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges)).toBeCloseTo(
      1 / 16,
      10,
    );

    expect(computeRisk(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges, "gc", "AR")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "AR"),
    );
    expect(computeRisk(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges, "gc", "AD")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "AD"),
    );
    expect(computeRisk(withPlaceholderAncestors.nodes, withPlaceholderAncestors.edges, "gc", "XLR")).toEqual(
      computeRisk(allReal.nodes, allReal.edges, "gc", "XLR"),
    );

    // Raw isPlaceholder flag must not be mutated at read time.
    for (const id of ["gf", "gm", "u1", "u2"]) {
      expect(withPlaceholderAncestors.nodes.find((n) => n.id === id)?.isPlaceholder).toBe(true);
    }
  });

  it("treats placeholder parents on a path between a confirmed grandparent and a confirmed child as real", () => {
    const gp = makeNode("gp", "male", 100, 0, { label: "I:1" });
    const parent = makeNode("parent", "female", 100, 120, { label: "II:1", isPlaceholder: true });
    const child = makeNode("child", "male", 100, 240, { label: "III:1", proband: true });
    const nodes = [gp, parent, child];
    const edges: PedigreeEdge[] = [
      { id: "e1", type: "parent-child", sourceId: "gp", targetId: "parent" },
      { id: "e2", type: "parent-child", sourceId: "parent", targetId: "child" },
    ];

    expect(countPlaceholders(nodes, edges)).toBe(0);
    const stripped = stripPlaceholders(nodes, edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["gp", "parent", "child"]);
    expect(stripped.edges.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(parent.isPlaceholder).toBe(true);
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

  it("keeps a lone placeholder grandfather above a single confirmed line as a placeholder in stripPlaceholders, rendering, and prepareSvgForExport", () => {
    const gf = makeNode("gf", "male", 100, 0, { label: "I:1", isPlaceholder: true });
    const gm = makeNode("gm", "female", 200, 0, { label: "I:2", isPlaceholder: true });
    const child = makeNode("child", "female", 150, 120, { label: "II:1", proband: true });
    const phLeaf = makeNode("ph_leaf", "unknown", 300, 120, { label: "Unasked", isPlaceholder: true });

    const nodes = [gf, gm, child, phLeaf];
    const edges: PedigreeEdge[] = [
      { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
      { id: "pc_gf_child", type: "parent-child", sourceId: "gf", targetId: "child" },
      { id: "pc_gf_leaf", type: "parent-child", sourceId: "gf", targetId: "ph_leaf" },
      // Duplicate edge to the same confirmed child must not promote gf to a join.
      { id: "pc_gf_child_dup", type: "parent-child", sourceId: "gf", targetId: "child" },
    ];

    // 1. stripPlaceholders drops gf (lone placeholder above single confirmed line), gm, and phLeaf.
    const stripped = stripPlaceholders(nodes, edges);
    expect(stripped.nodes.map((n) => n.id)).toEqual(["child"]);
    expect(stripped.edges).toEqual([]);
    expect(gf.isPlaceholder).toBe(true);

    // 2. Renderer draws gf, gm, and phLeaf as placeholders, while keeping child real.
    const { container } = render(createElement(ReadOnlyCanvas, { canvas: { nodes, edges, annotations: [] } }));
    const svgEl = container.querySelector("svg") as SVGSVGElement;
    expect(svgEl).not.toBeNull();

    for (const phId of ["gf", "gm", "ph_leaf"]) {
      const el = svgEl.querySelector(`#node-shape-${phId}`);
      expect(el).not.toBeNull();
      expect(el?.getAttribute("data-placeholder")).toBe("true");
      expect(el?.getAttribute("opacity")).toBe("0.35");
    }

    const childEl = svgEl.querySelector("#node-shape-child");
    expect(childEl).not.toBeNull();
    expect(childEl?.getAttribute("data-placeholder")).toBeNull();

    // 3. prepareSvgForExport keeps only child and strips gf, gm, and phLeaf.
    const { clone, vb } = prepareSvgForExport(svgEl, nodes, { edges });
    expect(clone.querySelector("#node-shape-child")).not.toBeNull();
    expect(clone.querySelector("#node-shape-gf")).toBeNull();
    expect(clone.querySelector("#node-shape-gm")).toBeNull();
    expect(clone.querySelector("#node-shape-ph_leaf")).toBeNull();
    expect(clone.querySelector('[data-placeholder="true"]')).toBeNull();
    expect(clone.querySelector('[data-placeholder-edge="true"]')).toBeNull();
    expect(vb).toEqual(computeExportViewBox([child], []));

    // Calling prepareSvgForExport without edges still strips gf because the SVG DOM has data-placeholder on it.
    const { clone: cloneNoEdges, vb: vbNoEdges } = prepareSvgForExport(svgEl, nodes);
    expect(cloneNoEdges.querySelector("#node-shape-child")).not.toBeNull();
    expect(cloneNoEdges.querySelector("#node-shape-gf")).toBeNull();
    expect(cloneNoEdges.querySelector("#node-shape-ph_leaf")).toBeNull();
    expect(vbNoEdges).toEqual(vb);
  });

  it("handles lone ancestor chains, placeholder cycles, exports, and ExportModal notice accurately", () => {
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
    expect(stripped.nodes.map((n) => n.id)).toEqual(["confirmed"]);
    expect(stripped.edges).toEqual([]);

    const info = { title: "GuardFamily", patientId: 1, notes: null };
    const realCanvas: CanvasData = {
      nodes: [confirmed],
      edges: [],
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

    // All 5 placeholders (ggp, gp, cyc_a, cyc_b, leaf) stay excluded when no join or confirmed ancestor exists.
    expect(screen.getByText(/5 unasked placeholders excluded from non-\.ppro exports/i)).toBeTruthy();
  });

  it("treats kept bridging/joining placeholders as statusUnknown in XLD, AD, and AR risk math", () => {
    // Confirmed affected proband + confirmed unaffected brother under unasked placeholder parents (kept as joins).
    const fam = makeBaseFamily(true);
    const xldRes = computeRisk(fam.nodes, fam.edges, "sibling", "XLD");
    expect(xldRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(xldRes.confidence).toBe("inferred");
    expect(xldRes.mathSteps?.join(" ")).not.toMatch(/Mother passes normal X/i);

    const adRes = computeRisk(fam.nodes, fam.edges, "sibling", "AD");
    expect(adRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(adRes.mathSteps?.join(" ")).not.toMatch(/unaffected parents/i);

    // Bridging placeholder parent of aa (gf) x Aa (gm) grandparents transmits 0.75 (not 0.5) in AR.
    const gf = makeNode("gf", "male", 50, 0, { affected: true });
    const gm = makeNode("gm", "female", 150, 0, { carrier: true });
    const bridgingMother = makeNode("mother", "female", 100, 120, { isPlaceholder: true });
    const carrierFather = makeNode("father", "male", 250, 120, { carrier: true });
    const index = makeNode("index", "male", 175, 240, { proband: true });
    const arNodes = [gf, gm, bridgingMother, carrierFather, index];
    const arEdges: PedigreeEdge[] = [
      { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
      { id: "pc_gf_m", type: "parent-child", sourceId: "gf", targetId: "mother" },
      { id: "pc_gm_m", type: "parent-child", sourceId: "gm", targetId: "mother" },
      { id: "c_p", type: "couple", sourceId: "father", targetId: "mother" },
      { id: "pc_f_i", type: "parent-child", sourceId: "father", targetId: "index" },
      { id: "pc_m_i", type: "parent-child", sourceId: "mother", targetId: "index" },
    ];

    const arRes = computeRisk(arNodes, arEdges, "index", "AR");
    // Bridging mother: 0.5 Aa + 0.5 aa => transmits a with 0.75; father transmits 0.5 => index affected = 0.375.
    expect(arRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.375, 6);
    expect(arRes.mathSteps?.join(" ")).toContain("transmits a) = 0.75");
  });
});
