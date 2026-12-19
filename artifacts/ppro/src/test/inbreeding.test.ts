import { describe, it, expect } from "vitest";
import multiloopFixture from "./fixtures/consanguineous-multiloop-4gen.json";
import type { PedigreeNode, PedigreeEdge, RawPedigreeEdge } from "@/features/pedigree-editor/canvas/types";
import { toDomainEdge } from "@/features/pedigree-editor/utils/helpers";
import { calculateInbreeding, calculateKinship } from "@/lib/inbreeding";

describe("calculateInbreeding", () => {
  it("returns 0.25 (25%) inbreeding coefficient for sibling offspring", () => {
    const nodes: PedigreeNode[] = [
      {
        id: "pg1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GF",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "pg2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GM",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "s1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Father",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "s2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Mother",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "c",
        type: "unknown",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label: "Child",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const edges: PedigreeEdge[] = [
      { id: "e1", type: "parent-child", sourceId: "pg1", targetId: "s1" },
      { id: "e2", type: "parent-child", sourceId: "pg2", targetId: "s1" },
      { id: "e3", type: "parent-child", sourceId: "pg1", targetId: "s2" },
      { id: "e4", type: "parent-child", sourceId: "pg2", targetId: "s2" },
      { id: "e5", type: "parent-child", sourceId: "s1", targetId: "c" },
      { id: "e6", type: "parent-child", sourceId: "s2", targetId: "c" },
    ];

    const results = calculateInbreeding(nodes, edges);
    expect(results).toHaveLength(1);
    expect(results[0]!.nodeId).toBe("c");
    expect(results[0]!.fValue).toBe(0.25);
  });

  it("returns 0.0625 (6.25%) inbreeding coefficient for first-cousin offspring", () => {
    const nodes: PedigreeNode[] = [
      {
        id: "gp1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GP1",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "gp2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GP2",
        age: "",
        x: 0,
        y: 0,
      },

      {
        id: "sib1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Sib1",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "sp1",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Sp1",
        age: "",
        x: 0,
        y: 0,
      },

      {
        id: "sib2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Sib2",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "sp2",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Sp2",
        age: "",
        x: 0,
        y: 0,
      },

      {
        id: "c1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "C1 (Father)",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "c2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "C2 (Mother)",
        age: "",
        x: 0,
        y: 0,
      },

      {
        id: "child",
        type: "unknown",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label: "Child",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const edges: PedigreeEdge[] = [
      // gp1/gp2 parents of sib1 and sib2
      { id: "e1", type: "parent-child", sourceId: "gp1", targetId: "sib1" },
      { id: "e2", type: "parent-child", sourceId: "gp2", targetId: "sib1" },
      { id: "e3", type: "parent-child", sourceId: "gp1", targetId: "sib2" },
      { id: "e4", type: "parent-child", sourceId: "gp2", targetId: "sib2" },

      // c1 child of sib1 + sp1
      { id: "e5", type: "parent-child", sourceId: "sib1", targetId: "c1" },
      { id: "e6", type: "parent-child", sourceId: "sp1", targetId: "c1" },

      // c2 child of sib2 + sp2
      { id: "e7", type: "parent-child", sourceId: "sib2", targetId: "c2" },
      { id: "e8", type: "parent-child", sourceId: "sp2", targetId: "c2" },

      // child child of c1 + c2
      { id: "e9", type: "parent-child", sourceId: "c1", targetId: "child" },
      { id: "e10", type: "parent-child", sourceId: "c2", targetId: "child" },
    ];

    const results = calculateInbreeding(nodes, edges);
    expect(results).toHaveLength(1);
    expect(results[0]!.nodeId).toBe("child");
    expect(results[0]!.fValue).toBe(0.0625);
    expect(calculateKinship("c1", "c2", nodes, edges)).toBe(0.0625);
  });

  it("accounts for the (1 + F_A) ancestor inbreeding multiplier in multi-generation consanguinity", () => {
    const nodes: PedigreeNode[] = [
      {
        id: "gf",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GF",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "gm",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "GM",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "s1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "S1",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "s2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "S2",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "x",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "X",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "u1",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "U1",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "u2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "U2",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "c1",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "C1",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "c2",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "C2",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "leaf",
        type: "unknown",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label: "Leaf",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const edges: PedigreeEdge[] = [
      { id: "e1", type: "parent-child", sourceId: "gf", targetId: "s1" },
      { id: "e2", type: "parent-child", sourceId: "gm", targetId: "s1" },
      { id: "e3", type: "parent-child", sourceId: "gf", targetId: "s2" },
      { id: "e4", type: "parent-child", sourceId: "gm", targetId: "s2" },
      { id: "e5", type: "parent-child", sourceId: "s1", targetId: "x" },
      { id: "e6", type: "parent-child", sourceId: "s2", targetId: "x" },
      { id: "e7", type: "parent-child", sourceId: "x", targetId: "c1" },
      { id: "e8", type: "parent-child", sourceId: "u1", targetId: "c1" },
      { id: "e9", type: "parent-child", sourceId: "x", targetId: "c2" },
      { id: "e10", type: "parent-child", sourceId: "u2", targetId: "c2" },
      { id: "e11", type: "parent-child", sourceId: "c1", targetId: "leaf" },
      { id: "e12", type: "parent-child", sourceId: "c2", targetId: "leaf" },
    ];

    const results = calculateInbreeding(nodes, edges);
    const byId = new Map(results.map((r) => [r.nodeId, r.fValue]));
    expect(byId.get("x")).toBeCloseTo(0.25, 8);
    // Half-siblings sharing inbred parent X (F_X = 0.25): (0.5)^3 * (1 + 0.25) = 0.15625
    expect(byId.get("leaf")).toBeCloseTo(0.15625, 8);
    expect(calculateKinship("c1", "c2", nodes, edges)).toBeCloseTo(0.15625, 8);
  });

  it("handles stacked endogamous full-sib loops in polynomial time and degrades safely on cycles", () => {
    // 10-generation chained full-sib mating: F_t = 0.25 * (1 + 2*F_{t-1} + F_{t-2})
    const nodes: PedigreeNode[] = [
      {
        id: "a0",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "A0",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "b0",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "B0",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const edges: PedigreeEdge[] = [];
    for (let g = 1; g <= 10; g++) {
      const a = `a${g}`;
      const b = `b${g}`;
      const pa = `a${g - 1}`;
      const pb = `b${g - 1}`;
      nodes.push(
        {
          id: a,
          type: "male",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: a,
          age: "",
          x: 0,
          y: 0,
        },
        {
          id: b,
          type: "female",
          affected: false,
          carrier: false,
          deceased: false,
          proband: false,
          label: b,
          age: "",
          x: 0,
          y: 0,
        },
      );
      edges.push(
        { id: `e_${g}_1`, type: "parent-child", sourceId: pa, targetId: a },
        { id: `e_${g}_2`, type: "parent-child", sourceId: pb, targetId: a },
        { id: `e_${g}_3`, type: "parent-child", sourceId: pa, targetId: b },
        { id: `e_${g}_4`, type: "parent-child", sourceId: pb, targetId: b },
      );
    }

    const start = performance.now();
    const results = calculateInbreeding(nodes, edges);
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(50);
    const f10 = results.find((r) => r.nodeId === "a10")?.fValue ?? 0;
    expect(f10).toBeGreaterThan(0.85);
    expect(f10).toBeLessThan(1);

    // Cycle safety: self/mutual cycle must terminate with 0 instead of throwing/hanging
    const cycNodes: PedigreeNode[] = [
      {
        id: "x",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "X",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "y",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Y",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const cycEdges: PedigreeEdge[] = [
      { id: "c1", type: "parent-child", sourceId: "x", targetId: "y" },
      { id: "c2", type: "parent-child", sourceId: "y", targetId: "x" },
    ];
    expect(calculateInbreeding(cycNodes, cycEdges)).toEqual([]);
    expect(calculateKinship("x", "y", cycNodes, cycEdges)).toBe(0);
  });

  it("returns 0 for non-inbred pedigrees", () => {
    const nodes: PedigreeNode[] = [
      {
        id: "f",
        type: "male",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Father",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "m",
        type: "female",
        affected: false,
        carrier: false,
        deceased: false,
        proband: false,
        label: "Mother",
        age: "",
        x: 0,
        y: 0,
      },
      {
        id: "c",
        type: "unknown",
        affected: false,
        carrier: false,
        deceased: false,
        proband: true,
        label: "Child",
        age: "",
        x: 0,
        y: 0,
      },
    ];
    const edges: PedigreeEdge[] = [
      { id: "e1", type: "parent-child", sourceId: "f", targetId: "c" },
      { id: "e2", type: "parent-child", sourceId: "m", targetId: "c" },
    ];

    const results = calculateInbreeding(nodes, edges);
    expect(results).toHaveLength(0);
  });

  it("computes exact analytical F values across multi-loop 4+ gen consanguineous pedigree including (1 + F_A) compounding", () => {
    const nodes = multiloopFixture.nodes as PedigreeNode[];
    const edges = (multiloopFixture.edges as RawPedigreeEdge[]).map(toDomainEdge);

    const results = calculateInbreeding(nodes, edges);
    const fById = new Map(results.map((r) => [r.nodeId, r.fValue]));

    // Double first cousins (G2_DFC1 + G2_DFC2) -> F = 0.125
    expect(fById.get("G3_DFC_CHILD")).toBeCloseTo(0.125, 8);
    // First cousins (G2_FC1 + G2_FC2) -> F = 0.0625
    expect(fById.get("G3_FC_CHILD")).toBeCloseTo(0.0625, 8);
    // Uncle-niece (G1_U + G2_N) -> F = 0.125
    expect(fById.get("G3_UN_CHILD")).toBeCloseTo(0.125, 8);
    // Stacked loop (G3_DFC_CHILD + G3_FC_CHILD) -> F = 0.125
    expect(fById.get("G4_STACKED")).toBeCloseTo(0.125, 8);
    // Compounded (1 + F_A): first cousins sharing inbred grandmother G3_UN_CHILD (F_A = 0.125)
    // F = (1/32)*(1 + 0.125) + (1/32)*(1 + 0) = 0.06640625
    expect(fById.get("G6_PROBAND")).toBeCloseTo(0.06640625, 8);
  });
});
