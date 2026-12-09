import { describe, it, expect } from "vitest";
import { validatePedigree } from "@/lib/validate-pedigree";
import type { CanvasData, ValidationResult } from "@/lib/validate-types";

// Golden test: pins every validation issue (id, type, severity, message,
// detail, node and edge ids) and the order they are reported in. The expected
// output lives in fixtures/validate-pedigree-golden.json. Refactors must not
// change it.

function makeNode(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    type: "male" as const,
    affected: false,
    carrier: false,
    deceased: false,
    proband: false,
    label: `Node ${id}`,
    age: "",
    x: 0,
    y: 0,
    ...overrides,
  };
}

function makeEdge(
  id: string,
  sourceId: string,
  targetId: string,
  type: "couple" | "parent-child" | "consanguinity" | "divorced" | "separated" = "couple",
) {
  return { id, type, sourceId, targetId };
}

const CASES: Record<string, CanvasData> = {
  "orphaned edge and self loop": {
    nodes: [makeNode("a")],
    edges: [makeEdge("orphan", "a", "missing"), makeEdge("self", "a", "a", "parent-child")],
  },
  "duplicate edge and couple/parent-child conflict": {
    nodes: [makeNode("a"), makeNode("b", { type: "female" })],
    edges: [
      makeEdge("c1", "a", "b", "couple"),
      makeEdge("c2", "b", "a", "couple"),
      makeEdge("pc", "a", "b", "parent-child"),
    ],
  },
  "cycle in parent-child links": {
    nodes: [makeNode("a"), makeNode("b", { type: "female" }), makeNode("c")],
    edges: [
      makeEdge("p1", "a", "b", "parent-child"),
      makeEdge("p2", "b", "c", "parent-child"),
      makeEdge("p3", "c", "a", "parent-child"),
    ],
  },
  "multi-couple, single parents and isolated node": {
    nodes: [
      makeNode("hub"),
      makeNode("w1", { type: "female" }),
      makeNode("w2", { type: "female" }),
      makeNode("w3", { type: "female" }),
      makeNode("kid1"),
      makeNode("kid2", { type: "female" }),
      makeNode("solo", { type: "female" }),
      makeNode("loner"),
    ],
    edges: [
      makeEdge("m1", "hub", "w1"),
      makeEdge("m2", "hub", "w2"),
      makeEdge("m3", "hub", "w3"),
      makeEdge("k1", "hub", "kid1", "parent-child"),
      makeEdge("k2", "solo", "kid2", "parent-child"),
    ],
  },
  "invalid parent and partner types": {
    nodes: [
      makeNode("preg", { type: "pregnancy" }),
      makeNode("sab", { type: "sab" }),
      makeNode("still", { stillbirth: true }),
      makeNode("unk", { type: "unknown" }),
      makeNode("kid", { type: "female" }),
      makeNode("dad"),
    ],
    edges: [
      makeEdge("ip1", "preg", "kid", "parent-child"),
      makeEdge("ip2", "still", "kid", "parent-child"),
      makeEdge("ip3", "unk", "kid", "parent-child"),
      makeEdge("ipt1", "sab", "dad", "couple"),
      makeEdge("ipt2", "dad", "preg", "divorced"),
      makeEdge("ipt3", "dad", "still", "separated"),
    ],
  },
  "too many parents and same-sex parents": {
    nodes: [
      makeNode("p1"),
      makeNode("p2"),
      makeNode("p3", { type: "female" }),
      makeNode("kid"),
      makeNode("ms1"),
      makeNode("ms2"),
      makeNode("sib"),
      makeNode("gx", { type: "unknown" }),
      makeNode("gy"),
    ],
    edges: [
      makeEdge("tp1", "p1", "kid", "parent-child"),
      makeEdge("tp2", "p2", "kid", "parent-child"),
      makeEdge("tp3", "p3", "kid", "parent-child"),
      makeEdge("ss1", "ms1", "sib", "parent-child"),
      makeEdge("ss2", "ms2", "sib", "parent-child"),
      makeEdge("ss3", "gx", "gy", "parent-child"),
      makeEdge("ss4", "gy", "gx", "parent-child"),
      makeEdge("ssc", "ms1", "ms2", "couple"),
      makeEdge("unk-couple", "gx", "gy", "couple"),
    ],
  },
  "same-sex couples and sibling marriage": {
    nodes: [
      makeNode("f"),
      makeNode("m", { type: "female" }),
      makeNode("s1"),
      makeNode("s2", { type: "female" }),
      makeNode("x1"),
      makeNode("x2"),
    ],
    edges: [
      makeEdge("pf1", "f", "s1", "parent-child"),
      makeEdge("pm1", "m", "s1", "parent-child"),
      makeEdge("pf2", "f", "s2", "parent-child"),
      makeEdge("pm2", "m", "s2", "parent-child"),
      makeEdge("sm", "s1", "s2", "couple"),
      makeEdge("sm-dup", "s2", "s1", "consanguinity"),
      makeEdge("gay", "x1", "x2", "couple"),
    ],
  },
  "direct lineage and avuncular unions": {
    nodes: [
      makeNode("gp1"),
      makeNode("gp2", { type: "female" }),
      makeNode("par"),
      makeNode("par-sib", { type: "female" }),
      makeNode("child", { type: "female" }),
      makeNode("niece", { type: "female" }),
      makeNode("uncle"),
      makeNode("dad2"),
      makeNode("grand"),
      makeNode("grandkid"),
    ],
    edges: [
      makeEdge("g1", "gp1", "par", "parent-child"),
      makeEdge("g2", "gp2", "par", "parent-child"),
      makeEdge("g3", "gp1", "par-sib", "parent-child"),
      makeEdge("g4", "gp2", "par-sib", "parent-child"),
      makeEdge("g5", "par", "child", "parent-child"),
      makeEdge("g6", "par-sib", "niece", "parent-child"),
      makeEdge("g7", "dad2", "niece", "parent-child"),
      makeEdge("g8", "gp1", "uncle", "parent-child"),
      makeEdge("g9", "gp2", "uncle", "parent-child"),
      makeEdge("lineage", "child", "gp1", "couple"),
      makeEdge("avun", "uncle", "niece", "couple"),
      makeEdge("gkid", "grand", "grandkid", "couple"),
      makeEdge("gp-pc", "grand", "grandkid", "parent-child"),
      makeEdge("gp-pc2", "par", "grandkid", "parent-child"),
    ],
  },
  "clean pedigree with a cousin union": {
    nodes: [
      makeNode("gf"),
      makeNode("gm", { type: "female" }),
      makeNode("dad"),
      makeNode("aunt", { type: "female" }),
      makeNode("cousinA", { type: "female" }),
      makeNode("cousinB"),
    ],
    edges: [
      makeEdge("c1", "gf", "dad", "parent-child"),
      makeEdge("c2", "gm", "dad", "parent-child"),
      makeEdge("c3", "gf", "aunt", "parent-child"),
      makeEdge("c4", "gm", "aunt", "parent-child"),
      makeEdge("c5", "dad", "cousinA", "parent-child"),
      makeEdge("c6", "aunt", "cousinB", "parent-child"),
      makeEdge("cz", "cousinB", "cousinA", "couple"),
    ],
  },
};

function serialize(result: ValidationResult) {
  return {
    ...result,
    invalidNodeIds: [...result.invalidNodeIds],
    invalidEdgeIds: [...result.invalidEdgeIds],
  };
}

describe("validatePedigree golden output", () => {
  it("pins every case's issues, messages and order", async () => {
    const outputs = Object.fromEntries(
      Object.entries(CASES).map(([name, canvas]) => [name, serialize(validatePedigree(canvas))]),
    );
    await expect(JSON.stringify(outputs, null, 2)).toMatchFileSnapshot("./fixtures/validate-pedigree-golden.json");
  });

  it("reports every issue type at least once across the cases", () => {
    const seen = new Set(
      Object.values(CASES).flatMap((canvas) => validatePedigree(canvas).issues.map((i) => i.type)),
    );
    expect([...seen].sort()).toEqual(
      [
        "couple_parent_conflict",
        "cycle",
        "duplicate_edge",
        "incest_union",
        "invalid_parent_type",
        "invalid_partner_type",
        "isolated_node",
        "multi_couple",
        "orphaned_edge",
        "same_sex_couple",
        "same_sex_parents",
        "self_loop",
        "sibling_marriage",
        "single_parent",
        "too_many_parents",
      ].sort(),
    );
  });
});
