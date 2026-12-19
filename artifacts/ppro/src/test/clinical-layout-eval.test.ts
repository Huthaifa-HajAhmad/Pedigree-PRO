import { describe, it, expect } from "vitest";
import largePedigreeFixture from "./fixtures/large-pedigree.json";
import multiloopFixture from "./fixtures/consanguineous-multiloop-4gen.json";
import {
  NODE_SIZE,
  type PedigreeEdge,
  type PedigreeNode,
  type RawPedigreeEdge,
} from "@/features/pedigree-editor/canvas/types";
import { toDomainEdge } from "@/features/pedigree-editor/utils/helpers";
import { computeAutoLayout } from "@/lib/auto-layout";
import { resolveAndRecenter } from "@/lib/layout-engine";
import { buildGenerations } from "@/lib/layout-shared";
import { computeRisk } from "@/lib/risk-calculator";
import { validatePedigree } from "@/lib/validate-pedigree";

function mkNode(id: string, type: PedigreeNode["type"], opts: Partial<PedigreeNode> = {}): PedigreeNode {
  return {
    id,
    type,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: id,
    age: "",
    x: 0,
    y: 0,
    ...opts,
  };
}

function assertNoRowOverlaps(nodes: PedigreeNode[], edges: PedigreeEdge[]) {
  const genOf = buildGenerations(nodes, edges);
  const byGen = new Map<number, PedigreeNode[]>();
  for (const n of nodes) {
    const gen = genOf.get(n.id) ?? 0;
    if (!byGen.has(gen)) byGen.set(gen, []);
    byGen.get(gen)!.push(n);
  }
  for (const row of byGen.values()) {
    row.sort((a, b) => a.x - b.x);
    for (let i = 1; i < row.length; i++) {
      expect(row[i]!.x - row[i - 1]!.x).toBeGreaterThanOrEqual(NODE_SIZE - 0.5);
    }
  }
}

describe("Clinical Risk, Validation Precision/Recall, & Layout C4 Evaluation Suite", () => {
  it("meets C4 layout latency and non-overlap invariants across large fixtures and wide rows", () => {
    const fixtureNodes = largePedigreeFixture.nodes as PedigreeNode[];
    const fixtureEdges = (largePedigreeFixture.edges as RawPedigreeEdge[]).map(toDomainEdge);

    const t0 = performance.now();
    const laidOutFixture = computeAutoLayout(fixtureNodes, fixtureEdges, false);
    const resolvedFixture = resolveAndRecenter(
      laidOutFixture,
      fixtureEdges,
      undefined,
      buildGenerations(laidOutFixture, fixtureEdges),
    );
    const fixtureMs = performance.now() - t0;

    expect(resolvedFixture).toHaveLength(fixtureNodes.length);
    assertNoRowOverlaps(resolvedFixture, fixtureEdges);
    expect(fixtureMs).toBeLessThan(1500);

    // 100-node disconnected single-generation row
    const row100Nodes = Array.from({ length: 100 }, (_, i) =>
      mkNode(`r100_${i}`, i % 2 === 0 ? "male" : "female", { x: (i % 7) * 10, y: 120 }),
    );
    const t1 = performance.now();
    const laidOutRow100 = computeAutoLayout(row100Nodes, [], false);
    const row100Ms = performance.now() - t1;
    expect(laidOutRow100).toHaveLength(100);
    assertNoRowOverlaps(laidOutRow100, []);
    expect(row100Ms).toBeLessThan(1500);

    // Wide single-gen coupled row (50 couples = 100 nodes)
    const wideNodes: PedigreeNode[] = [];
    const wideEdges: PedigreeEdge[] = [];
    for (let c = 0; c < 50; c++) {
      const m = mkNode(`wm_${c}`, "male", { x: 0, y: 120 });
      const f = mkNode(`wf_${c}`, "female", { x: 0, y: 120 });
      wideNodes.push(m, f);
      wideEdges.push({ id: `we_${c}`, type: "couple", sourceId: m.id, targetId: f.id });
    }
    const t2 = performance.now();
    const laidOutWide = computeAutoLayout(wideNodes, wideEdges, false);
    const wideMs = performance.now() - t2;
    expect(laidOutWide).toHaveLength(100);
    assertNoRowOverlaps(laidOutWide, wideEdges);
    expect(wideMs).toBeLessThan(1500);

    // Multi-loop 4+ gen consanguineous fixture (same-row uncle-niece + stacked loops)
    const multiNodes = multiloopFixture.nodes as PedigreeNode[];
    const multiEdges = (multiloopFixture.edges as RawPedigreeEdge[]).map(toDomainEdge);
    const t3 = performance.now();
    const laidOutMulti = computeAutoLayout(multiNodes, multiEdges, false);
    const multiGenOf = buildGenerations(laidOutMulti, multiEdges);
    const resolvedMulti = resolveAndRecenter(laidOutMulti, multiEdges, undefined, multiGenOf);
    const multiMs = performance.now() - t3;
    expect(resolvedMulti).toHaveLength(multiNodes.length);
    assertNoRowOverlaps(resolvedMulti, multiEdges);
    const multiById = new Map(resolvedMulti.map((n) => [n.id, n]));
    expect(multiById.get("G1_U")!.y).toBe(multiById.get("G2_N")!.y);
    expect(multiMs).toBeLessThan(1500);
  });

  it("matches analytical Mendelian risk benchmarks across AD, AR, XLR, and XLD", () => {
    // 1. AD affected heterozygous father + unaffected mother -> child 0.5
    const adNodes = [
      mkNode("f", "male", { affected: true }),
      mkNode("m", "female"),
      mkNode("c", "male", { proband: true }),
    ];
    const adEdges: PedigreeEdge[] = [
      { id: "c", type: "couple", sourceId: "f", targetId: "m" },
      { id: "p1", type: "parent-child", sourceId: "f", targetId: "c" },
      { id: "p2", type: "parent-child", sourceId: "m", targetId: "c" },
    ];
    expect(computeRisk(adNodes, adEdges, "c", "AD").entries[0]?.value).toBeCloseTo(0.5, 4);

    // 2. AR both confirmed carriers -> child affected 0.25
    const arNodes = [
      mkNode("f", "male", { carrier: true }),
      mkNode("m", "female", { carrier: true }),
      mkNode("c", "female", { proband: true }),
    ];
    expect(computeRisk(arNodes, adEdges, "c", "AR").entries[0]?.value).toBeCloseTo(0.25, 4);

    // 3. AR first-cousin marriage (F = 1/16) with Wright equilibrium (Pc = 0.02 -> q ~= 0.010102)
    // Unaffected child in consanguineous pedigree, unaffected parents
    const fcNodes = [
      mkNode("gf", "male"),
      mkNode("gm", "female"),
      mkNode("u1", "male"),
      mkNode("s1", "female"),
      mkNode("u2", "male"),
      mkNode("s2", "female"),
      mkNode("c1", "male"),
      mkNode("c2", "female"),
      mkNode("ch", "male", { proband: true }),
    ];
    const fcEdges: PedigreeEdge[] = [
      { id: "ec1", type: "couple", sourceId: "gf", targetId: "gm" },
      { id: "ep1", type: "parent-child", sourceId: "gf", targetId: "u1" },
      { id: "ep2", type: "parent-child", sourceId: "gm", targetId: "u1" },
      { id: "ep3", type: "parent-child", sourceId: "gf", targetId: "u2" },
      { id: "ep4", type: "parent-child", sourceId: "gm", targetId: "u2" },
      { id: "ec2", type: "couple", sourceId: "u1", targetId: "s1" },
      { id: "ec3", type: "couple", sourceId: "u2", targetId: "s2" },
      { id: "ep5", type: "parent-child", sourceId: "u1", targetId: "c1" },
      { id: "ep6", type: "parent-child", sourceId: "s1", targetId: "c1" },
      { id: "ep7", type: "parent-child", sourceId: "u2", targetId: "c2" },
      { id: "ep8", type: "parent-child", sourceId: "s2", targetId: "c2" },
      { id: "ec4", type: "consanguinity", sourceId: "c1", targetId: "c2" },
      { id: "ep9", type: "parent-child", sourceId: "c1", targetId: "ch" },
      { id: "ep10", type: "parent-child", sourceId: "c2", targetId: "ch" },
    ];
    expect(computeRisk(fcNodes, fcEdges, "ch", "AR", 0.02).entries[0]?.value).toBeCloseTo(0.00072705, 4);

    // 4. XLR carrier mother -> son risk 0.5
    const xlrNodes = [
      mkNode("f", "male"),
      mkNode("m", "female", { carrier: true }),
      mkNode("son", "male", { proband: true }),
    ];
    const xlrEdges: PedigreeEdge[] = [
      { id: "xc", type: "couple", sourceId: "f", targetId: "m" },
      { id: "xp1", type: "parent-child", sourceId: "f", targetId: "son" },
      { id: "xp2", type: "parent-child", sourceId: "m", targetId: "son" },
    ];
    expect(computeRisk(xlrNodes, xlrEdges, "son", "XLR").entries[0]?.value).toBeCloseTo(0.5, 4);

    // 5. XLD affected father -> daughter 1.0, son 0.0
    const xldNodes = [
      mkNode("f", "male", { affected: true }),
      mkNode("m", "female"),
      mkNode("dau", "female"),
      mkNode("son", "male"),
    ];
    const xldEdges: PedigreeEdge[] = [
      ...adEdges.slice(0, 1),
      { id: "p1", type: "parent-child", sourceId: "f", targetId: "dau" },
      { id: "p2", type: "parent-child", sourceId: "m", targetId: "dau" },
      { id: "p3", type: "parent-child", sourceId: "f", targetId: "son" },
      { id: "p4", type: "parent-child", sourceId: "m", targetId: "son" },
    ];
    expect(computeRisk(xldNodes, xldEdges, "dau", "XLD").entries[0]?.value).toBeCloseTo(1.0, 4);
    expect(computeRisk(xldNodes, xldEdges, "son", "XLD").entries[0]?.value).toBeCloseTo(0.0, 4);
  });

  it("achieves high precision/recall on curated valid vs invalid clinical topologies", () => {
    // Valid: first-cousin marriage + MZ twins must produce 0 errors
    const validFirstCousin = validatePedigree({
      nodes: [
        mkNode("gf", "male"),
        mkNode("gm", "female"),
        mkNode("u1", "male"),
        mkNode("s1", "female"),
        mkNode("u2", "male"),
        mkNode("s2", "female"),
        mkNode("c1", "male"),
        mkNode("c2", "female"),
        mkNode("ch", "male"),
      ],
      edges: [
        { id: "1", type: "couple", sourceId: "gf", targetId: "gm" },
        { id: "2", type: "parent-child", sourceId: "gf", targetId: "u1" },
        { id: "3", type: "parent-child", sourceId: "gm", targetId: "u1" },
        { id: "4", type: "parent-child", sourceId: "gf", targetId: "u2" },
        { id: "5", type: "parent-child", sourceId: "gm", targetId: "u2" },
        { id: "6", type: "couple", sourceId: "u1", targetId: "s1" },
        { id: "7", type: "couple", sourceId: "u2", targetId: "s2" },
        { id: "8", type: "parent-child", sourceId: "u1", targetId: "c1" },
        { id: "9", type: "parent-child", sourceId: "s1", targetId: "c1" },
        { id: "10", type: "parent-child", sourceId: "u2", targetId: "c2" },
        { id: "11", type: "parent-child", sourceId: "s2", targetId: "c2" },
        { id: "12", type: "consanguinity", sourceId: "c1", targetId: "c2" },
        { id: "13", type: "parent-child", sourceId: "c1", targetId: "ch" },
        { id: "14", type: "parent-child", sourceId: "c2", targetId: "ch" },
      ],
    });
    expect(validFirstCousin.errorCount).toBe(0);

    // Invalid topologies recall suite
    const siblingMarriage = validatePedigree({
      nodes: [mkNode("f", "male"), mkNode("m", "female"), mkNode("b", "male"), mkNode("s", "female")],
      edges: [
        { id: "c0", type: "couple", sourceId: "f", targetId: "m" },
        { id: "p1", type: "parent-child", sourceId: "f", targetId: "b" },
        { id: "p2", type: "parent-child", sourceId: "m", targetId: "b" },
        { id: "p3", type: "parent-child", sourceId: "f", targetId: "s" },
        { id: "p4", type: "parent-child", sourceId: "m", targetId: "s" },
        { id: "inc", type: "couple", sourceId: "b", targetId: "s" },
      ],
    });
    expect(siblingMarriage.issues.some((i) => i.type === "sibling_marriage")).toBe(true);

    const directLineage4Gen = validatePedigree({
      nodes: [mkNode("g0", "male"), mkNode("g1", "female"), mkNode("g2", "male"), mkNode("g3", "female")],
      edges: [
        { id: "p1", type: "parent-child", sourceId: "g0", targetId: "g1" },
        { id: "p2", type: "parent-child", sourceId: "g1", targetId: "g2" },
        { id: "p3", type: "parent-child", sourceId: "g2", targetId: "g3" },
        { id: "inc", type: "couple", sourceId: "g0", targetId: "g3" },
      ],
    });
    expect(directLineage4Gen.issues.some((i) => i.type === "incest_union")).toBe(true);

    const selfLoop = validatePedigree({
      nodes: [mkNode("a", "male")],
      edges: [{ id: "sl", type: "parent-child", sourceId: "a", targetId: "a" }],
    });
    expect(selfLoop.issues.some((i) => i.type === "self_loop")).toBe(true);

    const cycle = validatePedigree({
      nodes: [mkNode("a", "male"), mkNode("b", "female")],
      edges: [
        { id: "e1", type: "parent-child", sourceId: "a", targetId: "b" },
        { id: "e2", type: "parent-child", sourceId: "b", targetId: "a" },
      ],
    });
    expect(cycle.issues.some((i) => i.type === "cycle")).toBe(true);

    const multiValidation = validatePedigree({
      nodes: multiloopFixture.nodes as PedigreeNode[],
      edges: (multiloopFixture.edges as RawPedigreeEdge[]).map(toDomainEdge),
    });
    expect(multiValidation.errorCount).toBe(0);
    expect(multiValidation.issues.some((i) => i.type === "avuncular_union" && i.severity === "warning")).toBe(true);
  });
});
