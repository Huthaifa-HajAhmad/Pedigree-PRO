import { describe, it, expect } from "vitest";
import type { CanvasData, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { NODE_SIZE } from "@/features/pedigree-editor/canvas/types";
import { pedigreeEditorReducer } from "@/features/pedigree-editor/context/reducer";
import { INITIAL_STATE } from "@/features/pedigree-editor/context/types";
import { mergeNodes } from "@/features/pedigree-editor/utils/merge-nodes";
import { validateNodeMerge } from "@/features/pedigree-editor/utils/merge-validation";

function mkNode(id: string, type: PedigreeNode["type"], opts: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: "",
    age: "",
    x: 100,
    y: 120,
    isPlaceholder: false,
    ...opts,
  };
}

describe("Same person atomic node merge (Task 8.2)", () => {
  it("rejects ancestor/descendant merges, >2 biological parents, and placeholder merges", () => {
    const lineageCanvas: CanvasData = {
      nodes: [
        mkNode("gp", "male", { x: 100, y: 0 }),
        mkNode("p", "male", { x: 100, y: 120 }),
        mkNode("c", "female", { x: 100, y: 240 }),
        mkNode("ph", "female", { x: 200, y: 0, isPlaceholder: true }),
      ],
      edges: [
        { id: "e1", type: "parent-child", sourceId: "gp", targetId: "p" },
        { id: "e2", type: "parent-child", sourceId: "p", targetId: "c" },
      ],
      annotations: [],
    };

    expect(validateNodeMerge(lineageCanvas, "gp", "c").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "c", "gp").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "ph", "gp").valid).toBe(false);
    expect(validateNodeMerge(lineageCanvas, "gp", "gp").valid).toBe(false);

    // Merging two nodes that together give a child 3 distinct parents
    const threeParentsCanvas: CanvasData = {
      nodes: [
        mkNode("f1", "male", { x: 100, y: 0 }),
        mkNode("m1", "female", { x: 200, y: 0 }),
        mkNode("f2", "male", { x: 300, y: 0 }),
        mkNode("m2", "female", { x: 400, y: 0 }),
        mkNode("a", "female", { x: 150, y: 120 }),
        mkNode("b", "female", { x: 350, y: 120 }),
      ],
      edges: [
        { id: "p1", type: "parent-child", sourceId: "f1", targetId: "a" },
        { id: "p2", type: "parent-child", sourceId: "m1", targetId: "a" },
        { id: "p3", type: "parent-child", sourceId: "f2", targetId: "b" },
        { id: "p4", type: "parent-child", sourceId: "m2", targetId: "b" },
      ],
      annotations: [],
    };
    expect(validateNodeMerge(threeParentsCanvas, "b", "a").valid).toBe(false);
  });

  it("rewrites edges/annotations, unions features & flags, deduplicates edges, and reverts in one UNDO", () => {
    const canvas: CanvasData = {
      nodes: [
        mkNode("gf", "male", { x: 100, y: 0 }),
        mkNode("gm", "female", { x: 200, y: 0 }),
        mkNode("dup", "male", {
          x: 400,
          y: 120,
          label: "Cousin Joe",
          age: "35",
          affected: true,
          features: [
            { id: "f1", text: "Hearing loss", hpoId: "HP:0000407" },
            { id: "f2", text: "Ataxia" },
          ],
        }),
        mkNode("target", "male", {
          x: 150,
          y: 120,
          carrier: true,
          notes: "Confirmed variant",
          features: [{ id: "f3", text: "Sensorineural hearing impairment", hpoId: "HP:0000407" }],
        }),
        mkNode("spouse", "female", { x: 500, y: 120 }),
        mkNode("child", "female", { x: 450, y: 240 }),
      ],
      edges: [
        { id: "e_gp", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "e_t1", type: "parent-child", sourceId: "gf", targetId: "target" },
        { id: "e_t2", type: "parent-child", sourceId: "gm", targetId: "target" },
        { id: "e_c1", type: "couple", sourceId: "dup", targetId: "spouse" },
        { id: "e_ch1", type: "parent-child", sourceId: "dup", targetId: "child" },
        { id: "e_ch2", type: "parent-child", sourceId: "spouse", targetId: "child" },
      ],
      annotations: [
        { id: "ann1", nodeId: "dup", text: "Index branch", color: "#000", fontSize: 12, position: "below" },
      ],
    };

    expect(validateNodeMerge(canvas, "dup", "target").valid).toBe(true);

    const state0 = { ...INITIAL_STATE, canvas };
    const state1 = pedigreeEditorReducer(state0, {
      type: "UPDATE_CANVAS",
      updater: (prev) => mergeNodes(prev, "dup", "target"),
    });

    const merged = state1.canvas;
    expect(merged.nodes.some((n) => n.id === "dup")).toBe(false);
    const survivor = merged.nodes.find((n) => n.id === "target")!;
    expect(survivor.label).toBe("Cousin Joe");
    expect(survivor.age).toBe("35");
    expect(survivor.notes).toBe("Confirmed variant");
    expect(survivor.affected).toBe(true);
    expect(survivor.carrier).toBe(true);
    expect(survivor.features).toHaveLength(2); // HP:0000407 deduplicated + Ataxia
    expect(merged.annotations[0]?.nodeId).toBe("target");
    expect(merged.edges.some((e) => e.sourceId === "target" && e.targetId === "child")).toBe(true);
    expect(merged.edges.some((e) => e.sourceId === "dup" || e.targetId === "dup")).toBe(false);

    // Zero overlaps after resolveAndRecenter
    const row120 = merged.nodes.filter((n) => Math.abs(n.y - 120) < 10).sort((a, b) => a.x - b.x);
    for (let i = 1; i < row120.length; i++) {
      expect(row120[i]!.x - row120[i - 1]!.x).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
    }

    // Single UNDO reverts completely
    const reverted = pedigreeEditorReducer(state1, { type: "UNDO" });
    expect(reverted.canvas).toEqual(canvas);
  });

  it("blocks couple partners, conflicting sexes, pregnancy/SAB into parent, and merges adding validatePedigree errors", () => {
    const coupleCanvas: CanvasData = {
      nodes: [mkNode("p1", "male"), mkNode("p2", "female", { x: 200 }), mkNode("m2", "male", { x: 300 })],
      edges: [{ id: "c1", type: "couple", sourceId: "p1", targetId: "p2" }],
      annotations: [],
    };
    const coupleRes = validateNodeMerge(coupleCanvas, "p1", "p2");
    expect(coupleRes.valid).toBe(false);
    expect(coupleRes.reason).toMatch(/couple|partner/i);

    const sexCanvas: CanvasData = {
      nodes: [mkNode("m", "male"), mkNode("f", "female", { x: 200 })],
      edges: [],
      annotations: [],
    };
    const sexRes = validateNodeMerge(sexCanvas, "m", "f");
    expect(sexRes.valid).toBe(false);
    expect(sexRes.reason).toMatch(/sex|male|female/i);

    const pregParentCanvas: CanvasData = {
      nodes: [
        mkNode("preg", "pregnancy", { x: 100 }),
        mkNode("sab", "sab", { x: 200 }),
        mkNode("parent", "female", { x: 300 }),
        mkNode("child", "male", { x: 300, y: 240 }),
      ],
      edges: [{ id: "pc1", type: "parent-child", sourceId: "parent", targetId: "child" }],
      annotations: [],
    };
    expect(validateNodeMerge(pregParentCanvas, "preg", "parent").valid).toBe(false);
    expect(validateNodeMerge(pregParentCanvas, "sab", "parent").valid).toBe(false);
    expect(validateNodeMerge(pregParentCanvas, "parent", "preg").valid).toBe(false);

    // Merge creating a sibling_marriage error (dup is sibling of target's spouse)
    const sibMarriageCanvas: CanvasData = {
      nodes: [
        mkNode("gf", "male", { x: 100, y: 0 }),
        mkNode("gm", "female", { x: 200, y: 0 }),
        mkNode("spouse", "female", { x: 150, y: 120 }),
        mkNode("dup", "male", { x: 250, y: 120 }),
        mkNode("target", "male", { x: 50, y: 120 }),
      ],
      edges: [
        { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "pc_s1", type: "parent-child", sourceId: "gf", targetId: "spouse" },
        { id: "pc_s2", type: "parent-child", sourceId: "gm", targetId: "spouse" },
        { id: "pc_d1", type: "parent-child", sourceId: "gf", targetId: "dup" },
        { id: "pc_d2", type: "parent-child", sourceId: "gm", targetId: "dup" },
        { id: "c_ts", type: "couple", sourceId: "target", targetId: "spouse" },
      ],
      annotations: [],
    };
    const sibRes = validateNodeMerge(sibMarriageCanvas, "dup", "target");
    expect(sibRes.valid).toBe(false);
    expect(sibRes.reason?.length).toBeGreaterThan(5);

    // Merge creating direct-lineage incest_union (dup is grandparent of target's spouse)
    const incestCanvas: CanvasData = {
      nodes: [
        mkNode("dup", "male", { x: 100, y: 0 }),
        mkNode("parent", "female", { x: 100, y: 120 }),
        mkNode("spouse", "female", { x: 100, y: 240 }),
        mkNode("target", "male", { x: 200, y: 240 }),
      ],
      edges: [
        { id: "pc1", type: "parent-child", sourceId: "dup", targetId: "parent" },
        { id: "pc2", type: "parent-child", sourceId: "parent", targetId: "spouse" },
        { id: "c1", type: "couple", sourceId: "target", targetId: "spouse" },
      ],
      annotations: [],
    };
    const incRes = validateNodeMerge(incestCanvas, "dup", "target");
    expect(incRes.valid).toBe(false);
    expect(incRes.reason?.length).toBeGreaterThan(5);
  });

  it("preserves genetic/visual fields, prevents unknown interview flags overriding confirmed data, keeps twin metadata, and re-layouts shifted generations respecting pinned nodes", () => {
    const canvas: CanvasData = {
      nodes: [
        mkNode("gf", "male", { x: 100, y: 120 }),
        mkNode("gm", "female", { x: 200, y: 120 }),
        mkNode("target", "male", {
          x: 150,
          y: 240,
          pinned: true,
          age: "42",
          affected: false,
          genotype: "+/-",
          color: "#112233",
          features: [{ id: "ft1", text: "Ataxia" }],
          interview: { statusUnknown: false, ageUnknown: true }, // explicit known status, stale ageUnknown, plus known features
        }),
        mkNode("dup", "male", {
          x: 400,
          y: 120,
          genotype: "-/-", // target non-empty should win
          genotype2: "c.123A>G",
          additionalGenotypes: ["BRCA2+"],
          affectedLevel: 2,
          insideText: "P1",
          shading: "half",
          color: "#999999", // target non-empty should win
          color2: "#445566",
          colorQ1: "#aa0000",
          colorQ2: "#00aa00",
          colorQ3: "#0000aa",
          colorQ4: "#aaaa00",
          interview: { statusUnknown: true, ageUnknown: true, featuresUnknown: true },
        }),
        mkNode("spouse", "female", { x: 500, y: 120 }),
        mkNode("twinA", "male", { x: 450, y: 240 }),
        mkNode("twinB", "male", { x: 520, y: 240 }),
      ],
      edges: [
        { id: "e_gp", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "e_t1", type: "parent-child", sourceId: "gf", targetId: "target" },
        { id: "e_t2", type: "parent-child", sourceId: "gm", targetId: "target" },
        // target already had a non-twin parent-child edge to twinA (ordered first) + dup adds twin metadata
        { id: "e_tgt_tA", type: "parent-child", sourceId: "target", targetId: "twinA" },
        { id: "e_dup_tA", type: "parent-child", sourceId: "dup", targetId: "twinA", twinGroup: "tg1", twinType: "m" },
        { id: "e_dup_tB", type: "parent-child", sourceId: "dup", targetId: "twinB", twinGroup: "tg1", twinType: "m" },
        { id: "e_sp", type: "couple", sourceId: "dup", targetId: "spouse" },
        { id: "e_sp_tA", type: "parent-child", sourceId: "spouse", targetId: "twinA" },
        { id: "e_sp_tB", type: "parent-child", sourceId: "spouse", targetId: "twinB" },
      ],
      annotations: [],
    };

    const merged = mergeNodes(canvas, "dup", "target");
    const survivor = merged.nodes.find((n) => n.id === "target")!;

    // Visual & genetic fields preserved (target non-empty kept, gaps filled from dup)
    expect(survivor.genotype).toBe("+/-");
    expect(survivor.genotype2).toBe("c.123A>G");
    expect(survivor.additionalGenotypes).toEqual(["BRCA2+"]);
    expect(survivor.affectedLevel).toBe(2);
    expect(survivor.insideText).toBe("P1");
    expect(survivor.shading).toBe("half");
    expect(survivor.color).toBe("#112233");
    expect(survivor.color2).toBe("#445566");
    expect(survivor.colorQ1).toBe("#aa0000");
    expect(survivor.colorQ2).toBe("#00aa00");
    expect(survivor.colorQ3).toBe("#0000aa");
    expect(survivor.colorQ4).toBe("#aaaa00");

    // Known values on target are not overridden by dup's *Unknown flags, and cleared when known
    expect(survivor.interview?.statusUnknown).toBe(false);
    expect(survivor.interview?.ageUnknown).toBe(false);
    expect(survivor.interview?.featuresUnknown).toBe(false);

    // Twin metadata preserved when collapsing duplicate parent-child edges
    const edgeToTwinA = merged.edges.find(
      (e) => e.type === "parent-child" && e.sourceId === "target" && e.targetId === "twinA",
    );
    expect(edgeToTwinA?.twinGroup).toBe("tg1");
    expect(edgeToTwinA?.twinType).toBe("m");

    // Pinned target keeps exact position, while shifted generation (twinA/twinB, spouse) moves to proper Y rows
    expect(survivor.x).toBe(150);
    expect(survivor.y).toBe(240);
    const twinANode = merged.nodes.find((n) => n.id === "twinA")!;
    const spouseNode = merged.nodes.find((n) => n.id === "spouse")!;
    expect(spouseNode.y).toBeCloseTo(240, 1);
    expect(twinANode.y).toBeGreaterThan(survivor.y + 40);
  });

  it("merges statusUnknown using explicit flags and affected status", () => {
    const mergePair = (tOpts: Partial<PedigreeNode>, dOpts: Partial<PedigreeNode>) => {
      const c: CanvasData = {
        nodes: [mkNode("target", "male", { x: 100, ...tOpts }), mkNode("dup", "male", { x: 250, ...dOpts })],
        edges: [],
        annotations: [],
      };
      return mergeNodes(c, "dup", "target").nodes.find((n) => n.id === "target")!;
    };

    expect(mergePair({}, {}).interview?.statusUnknown).toBeUndefined();
    expect(mergePair({}, { interview: { statusUnknown: true } }).interview?.statusUnknown).toBe(true);
    expect(mergePair({ interview: { statusUnknown: true } }, {}).interview?.statusUnknown).toBe(true);
    expect(mergePair({ affected: true }, { interview: { statusUnknown: true } }).interview?.statusUnknown).toBe(false);
    expect(
      mergePair({ interview: { statusUnknown: true } }, { interview: { statusUnknown: false } }).interview
        ?.statusUnknown,
    ).toBe(false);
    expect(mergePair({}, {}).interview?.statusAsked).toBeUndefined();
    expect(mergePair({}, { interview: { statusAsked: true } }).interview?.statusAsked).toBe(true);
    expect(mergePair({ interview: { statusAsked: true } }, {}).interview?.statusAsked).toBe(true);
    expect(
      mergePair({ interview: { statusAsked: false } }, { interview: { statusAsked: true } }).interview?.statusAsked,
    ).toBe(true);
  });

  it("blocks pregnancy/SAB merges with born people or each other, and blocks stillbirth into living person", () => {
    const canvas: CanvasData = {
      nodes: [
        mkNode("preg1", "pregnancy", { x: 100 }),
        mkNode("preg2", "pregnancy", { x: 150 }),
        mkNode("sab1", "sab", { x: 200 }),
        mkNode("sab2", "sab", { x: 250 }),
        mkNode("m", "male", { x: 300 }),
        mkNode("f", "female", { x: 350 }),
        mkNode("u", "unknown", { x: 400 }),
        mkNode("sb", "male", { x: 450, deceased: true, stillbirth: true }),
        mkNode("dec", "male", { x: 500, deceased: true }),
      ],
      edges: [],
      annotations: [],
    };

    for (const bornId of ["m", "f", "u"]) {
      const pRes = validateNodeMerge(canvas, "preg1", bornId);
      expect(pRes.valid).toBe(false);
      expect(pRes.reason).toMatch(/pregnancy|miscarriage|born/i);

      const sRes = validateNodeMerge(canvas, "sab1", bornId);
      expect(sRes.valid).toBe(false);
      expect(sRes.reason).toMatch(/pregnancy|miscarriage|born/i);
    }

    const psRes = validateNodeMerge(canvas, "preg1", "sab1");
    expect(psRes.valid).toBe(false);
    expect(psRes.reason).toMatch(/pregnancy|miscarriage|sab/i);

    const sbLiving1 = validateNodeMerge(canvas, "sb", "m");
    expect(sbLiving1.valid).toBe(false);
    expect(sbLiving1.reason).toMatch(/stillbirth|living/i);

    const sbLiving2 = validateNodeMerge(canvas, "m", "sb");
    expect(sbLiving2.valid).toBe(false);
    expect(sbLiving2.reason).toMatch(/stillbirth|living/i);

    expect(validateNodeMerge(canvas, "preg1", "preg2").valid).toBe(true);
    expect(validateNodeMerge(canvas, "sab1", "sab2").valid).toBe(true);
    expect(validateNodeMerge(canvas, "sb", "dec").valid).toBe(true);
  });

  it("unions additionalGenotypes, picks affectedLevel from affected node, clears parentsUnknown, and keeps specific couple edge", () => {
    const canvas: CanvasData = {
      nodes: [
        mkNode("gf", "male", { x: 100, y: 0 }),
        mkNode("gm", "female", { x: 200, y: 0 }),
        mkNode("target", "male", {
          x: 150,
          y: 120,
          affected: false,
          affectedLevel: 3,
          additionalGenotypes: ["BRCA1+", "BRCA2+"],
          interview: { parentsUnknown: true },
        }),
        mkNode("dup", "male", {
          x: 350,
          y: 120,
          affected: true,
          affectedLevel: 1,
          additionalGenotypes: ["BRCA2+", "TP53+"],
        }),
        mkNode("sp", "female", { x: 450, y: 120 }),
      ],
      edges: [
        { id: "c_gp", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "pc1", type: "parent-child", sourceId: "gf", targetId: "dup" },
        { id: "pc2", type: "parent-child", sourceId: "gm", targetId: "dup" },
        { id: "c_t", type: "couple", sourceId: "target", targetId: "sp" },
        { id: "c_d", type: "divorced", sourceId: "dup", targetId: "sp" },
      ],
      annotations: [],
    };

    const merged = mergeNodes(canvas, "dup", "target");
    const survivor = merged.nodes.find((n) => n.id === "target")!;
    expect(survivor.additionalGenotypes).toEqual(["BRCA1+", "BRCA2+", "TP53+"]);
    expect(survivor.affectedLevel).toBe(1);
    expect(survivor.interview?.parentsUnknown).toBeUndefined();

    const spEdges = merged.edges.filter(
      (e) =>
        e.type !== "parent-child" &&
        ((e.sourceId === "target" && e.targetId === "sp") || (e.sourceId === "sp" && e.targetId === "target")),
    );
    expect(spEdges).toHaveLength(1);
    expect(spEdges[0]?.type).toBe("divorced");

    // When both are affected, larger affectedLevel wins; separated beats couple; consanguinity beats divorced
    const bothAffCanvas: CanvasData = {
      nodes: [
        mkNode("t2", "male", { x: 100, affected: true, affectedLevel: 1, interview: { parentsUnknown: true } }),
        mkNode("d2", "male", { x: 250, affected: true, affectedLevel: 3 }),
        mkNode("p2", "female", { x: 350 }),
      ],
      edges: [
        { id: "e_sep", type: "separated", sourceId: "t2", targetId: "p2" },
        { id: "e_cpl", type: "couple", sourceId: "d2", targetId: "p2" },
      ],
      annotations: [],
    };
    const merged2 = mergeNodes(bothAffCanvas, "d2", "t2");
    const s2 = merged2.nodes.find((n) => n.id === "t2")!;
    expect(s2.affectedLevel).toBe(3);
    expect(s2.interview?.parentsUnknown).toBe(true);
    expect(merged2.edges.find((e) => e.type !== "parent-child")?.type).toBe("separated");

    const consCanvas: CanvasData = {
      ...bothAffCanvas,
      edges: [
        { id: "e_div", type: "divorced", sourceId: "t2", targetId: "p2" },
        { id: "e_con", type: "consanguinity", sourceId: "d2", targetId: "p2" },
      ],
    };
    const merged3 = mergeNodes(consCanvas, "d2", "t2");
    expect(merged3.edges.find((e) => e.type !== "parent-child")?.type).toBe("consanguinity");
  });

  it("drops sexUnknown when merged node type is not unknown, and keeps it when both are unknown", () => {
    const knownTargetCanvas: CanvasData = {
      nodes: [
        mkNode("target", "male", { x: 100 }),
        mkNode("dup", "unknown", { x: 250, interview: { sexUnknown: true } }),
      ],
      edges: [],
      annotations: [],
    };
    const mergedKnown = mergeNodes(knownTargetCanvas, "dup", "target");
    const survivorKnown = mergedKnown.nodes.find((n) => n.id === "target")!;
    expect(survivorKnown.type).toBe("male");
    expect(survivorKnown.interview?.sexUnknown).toBeUndefined();

    const unknownTargetCanvas: CanvasData = {
      nodes: [
        mkNode("target", "unknown", { x: 100, interview: { sexUnknown: true } }),
        mkNode("dup", "female", { x: 250 }),
      ],
      edges: [],
      annotations: [],
    };
    const mergedResolved = mergeNodes(unknownTargetCanvas, "dup", "target");
    const survivorResolved = mergedResolved.nodes.find((n) => n.id === "target")!;
    expect(survivorResolved.type).toBe("female");
    expect(survivorResolved.interview?.sexUnknown).toBeUndefined();

    const bothUnknownCanvas: CanvasData = {
      nodes: [
        mkNode("target", "unknown", { x: 100 }),
        mkNode("dup", "unknown", { x: 250, interview: { sexUnknown: true } }),
      ],
      edges: [],
      annotations: [],
    };
    const mergedUnknown = mergeNodes(bothUnknownCanvas, "dup", "target");
    const survivorUnknown = mergedUnknown.nodes.find((n) => n.id === "target")!;
    expect(survivorUnknown.type).toBe("unknown");
    expect(survivorUnknown.interview?.sexUnknown).toBe(true);
  });
});
