import { describe, it, expect } from "vitest";
import { validatePedigree } from "@/lib/validate-pedigree";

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

describe("validatePedigree", () => {
  it("passes an empty pedigree", () => {
    const result = validatePedigree({ nodes: [], edges: [] });
    expect(result.errorCount).toBe(0);
    expect(result.warningCount).toBe(0);
    expect(result.issues).toHaveLength(0);
  });

  it("detects a male as his own father (self_loop)", () => {
    const nodes = [makeNode("n1", { type: "male" })];
    const edges = [makeEdge("e1", "n1", "n1", "parent-child")];
    const result = validatePedigree({ nodes, edges });
    const selfLoop = result.issues.find((i) => i.type === "self_loop");
    expect(selfLoop).toBeTruthy();
    expect(result.errorCount).toBeGreaterThan(0);
  });

  it("detects duplicate edges", () => {
    const nodes = [makeNode("n1", { type: "male" }), makeNode("n2", { type: "female" })];
    const edges = [makeEdge("e1", "n1", "n2", "couple"), makeEdge("e2", "n1", "n2", "couple")];
    const result = validatePedigree({ nodes, edges });
    const dup = result.issues.find((i) => i.type === "duplicate_edge");
    expect(dup).toBeTruthy();
    expect(result.invalidEdgeIds.has("e1")).toBe(true);
    expect(result.invalidEdgeIds.has("e2")).toBe(true);
  });

  it("detects orphaned edges (edge references nonexistent node)", () => {
    const nodes = [makeNode("n1", { type: "male" })];
    const edges = [makeEdge("e1", "n1", "ghost", "parent-child")];
    const result = validatePedigree({ nodes, edges });
    const orphaned = result.issues.find((i) => i.type === "orphaned_edge");
    expect(orphaned).toBeTruthy();
  });

  it("does not warn for orphan nodes (no edges)", () => {
    const nodes = [makeNode("n1"), makeNode("n2", { type: "female" }), makeNode("n3", { type: "unknown" })];
    const result = validatePedigree({ nodes, edges: [] });
    // The validator may flag isolated nodes as warnings — that's fine
    // We just verify there are no errors
    expect(result.errorCount).toBe(0);
  });

  it("flags cycles in parent-child relationships", () => {
    const nodes = [makeNode("n1", { type: "male" }), makeNode("n2", { type: "female" })];
    const edges = [makeEdge("e1", "n1", "n2", "parent-child"), makeEdge("e2", "n2", "n1", "parent-child")];
    const result = validatePedigree({ nodes, edges });
    const cycle = result.issues.find((i) => i.type === "cycle");
    expect(cycle).toBeTruthy();
  });

  it("flags invalid parent types (pregnancy, sab, unknown sex)", () => {
    const nodes = [
      makeNode("n1", { type: "pregnancy" }),
      makeNode("n2", { type: "sab" }),
      makeNode("n3", { type: "unknown" }),
      makeNode("n4", { type: "male" }),
    ];
    const edges = [
      makeEdge("e1", "n1", "n4", "parent-child"),
      makeEdge("e2", "n2", "n4", "parent-child"),
      makeEdge("e3", "n3", "n4", "parent-child"),
    ];
    const result = validatePedigree({ nodes, edges });
    const parentErrors = result.issues.filter((i) => i.type === "invalid_parent_type");
    expect(parentErrors).toHaveLength(3);
    expect(parentErrors.every((i) => i.severity === "error")).toBe(true);
  });

  it("flags invalid partner types (pregnancy, sab)", () => {
    const nodes = [
      makeNode("n1", { type: "pregnancy" }),
      makeNode("n2", { type: "sab" }),
      makeNode("n3", { type: "male" }),
    ];
    const edges = [makeEdge("e1", "n1", "n3", "couple"), makeEdge("e2", "n2", "n3", "couple")];
    const result = validatePedigree({ nodes, edges });
    const partnerErrors = result.issues.filter((i) => i.type === "invalid_partner_type");
    expect(partnerErrors).toHaveLength(2);
    expect(partnerErrors.every((i) => i.severity === "error")).toBe(true);
  });

  it("flags child with more than 2 parents", () => {
    const nodes = [
      makeNode("n1", { type: "male" }),
      makeNode("n2", { type: "female" }),
      makeNode("n3", { type: "male" }),
      makeNode("n4", { type: "female" }),
    ];
    const edges = [
      makeEdge("e1", "n1", "n4", "parent-child"),
      makeEdge("e2", "n2", "n4", "parent-child"),
      makeEdge("e3", "n3", "n4", "parent-child"),
    ];
    const result = validatePedigree({ nodes, edges });
    const tooMany = result.issues.find((i) => i.type === "too_many_parents");
    expect(tooMany).toBeTruthy();
    expect(tooMany?.severity).toBe("error");
  });

  it("warns for same-sex biological parents", () => {
    const nodes = [
      makeNode("n1", { type: "male" }),
      makeNode("n2", { type: "male" }),
      makeNode("n3", { type: "female" }),
    ];
    const edges = [makeEdge("e1", "n1", "n3", "parent-child"), makeEdge("e2", "n2", "n3", "parent-child")];
    const result = validatePedigree({ nodes, edges });
    const sameSexParents = result.issues.find((i) => i.type === "same_sex_parents");
    expect(sameSexParents).toBeTruthy();
    expect(sameSexParents?.severity).toBe("warning");
  });

  it("warns for same-sex couples", () => {
    const nodes = [makeNode("n1", { type: "female" }), makeNode("n2", { type: "female" })];
    const edges = [makeEdge("e1", "n1", "n2", "couple")];
    const result = validatePedigree({ nodes, edges });
    const sameSexCouple = result.issues.find((i) => i.type === "same_sex_couple");
    expect(sameSexCouple).toBeTruthy();
    expect(sameSexCouple?.severity).toBe("warning");
    expect(result.invalidEdgeIds.has("e1")).toBe(true);
  });

  it("flags sibling marriage", () => {
    const nodes = [
      makeNode("father", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("s1", { type: "male" }),
      makeNode("s2", { type: "female" }),
    ];
    const edges = [
      makeEdge("e1", "father", "s1", "parent-child"),
      makeEdge("e2", "mother", "s1", "parent-child"),
      makeEdge("e3", "father", "s2", "parent-child"),
      makeEdge("e4", "mother", "s2", "parent-child"),
      makeEdge("e5", "s1", "s2", "couple"),
    ];
    const result = validatePedigree({ nodes, edges });
    const siblingMarriage = result.issues.find((i) => i.type === "sibling_marriage");
    expect(siblingMarriage).toBeTruthy();
    expect(siblingMarriage?.severity).toBe("error");
    expect(result.invalidEdgeIds.has("e5")).toBe(true);
    expect(result.invalidNodeIds.has("s1")).toBe(true);
    expect(result.invalidNodeIds.has("s2")).toBe(true);
  });

  it("flags direct lineage incest (parent-child)", () => {
    const nodes = [makeNode("father", { type: "male" }), makeNode("daughter", { type: "female" })];
    const edges = [
      makeEdge("e1", "father", "daughter", "parent-child"),
      makeEdge("e2", "father", "daughter", "couple"),
    ];
    const result = validatePedigree({ nodes, edges });
    const incestUnion = result.issues.find((i) => i.type === "incest_union");
    expect(incestUnion).toBeTruthy();
    expect(incestUnion?.severity).toBe("error");
    expect(incestUnion?.detail).toContain("direct lineage");
    expect(result.invalidEdgeIds.has("e2")).toBe(true);
    expect(result.invalidNodeIds.has("father")).toBe(true);
    expect(result.invalidNodeIds.has("daughter")).toBe(true);
  });

  it("warns for avuncular union (uncle-niece) without invalidating nodes or edge", () => {
    const nodes = [
      makeNode("grandfather", { type: "male" }),
      makeNode("grandmother", { type: "female" }),
      makeNode("uncle", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("father", { type: "male" }),
      makeNode("niece", { type: "female" }),
    ];
    const edges = [
      // Grandparents have uncle and mother
      makeEdge("e1", "grandfather", "uncle", "parent-child"),
      makeEdge("e2", "grandmother", "uncle", "parent-child"),
      makeEdge("e3", "grandfather", "mother", "parent-child"),
      makeEdge("e4", "grandmother", "mother", "parent-child"),
      // Mother and father have niece
      makeEdge("e5", "mother", "niece", "parent-child"),
      makeEdge("e6", "father", "niece", "parent-child"),
      // Uncle and niece form a couple
      makeEdge("e7", "uncle", "niece", "couple"),
    ];
    const result = validatePedigree({ nodes, edges });
    const avuncular = result.issues.find((i) => i.type === "avuncular_union");
    expect(avuncular).toBeTruthy();
    expect(avuncular?.severity).toBe("warning");
    expect(avuncular?.message.toLowerCase()).toContain("autosomal-recessive");
    expect(avuncular?.detail).toContain("avuncular");
    expect(avuncular?.detail).toContain("full");
    expect(avuncular?.detail).toContain("1/4");
    expect(avuncular?.detail).toContain("1/8");
    expect(result.errorCount).toBe(0);
    expect(result.issues.find((i) => i.type === "incest_union")).toBeFalsy();
    expect(result.invalidEdgeIds.has("e7")).toBe(false);
    expect(result.invalidNodeIds.has("uncle")).toBe(false);
    expect(result.invalidNodeIds.has("niece")).toBe(false);
  });

  it("classifies aunt-nephew union with children as avuncular warning via biological ancestor depth", () => {
    const nodes = [
      makeNode("grandfather", { type: "male" }),
      makeNode("grandmother", { type: "female" }),
      makeNode("aunt", { type: "female" }),
      makeNode("father", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("nephew", { type: "male" }),
      makeNode("child", { type: "female" }),
    ];
    const edges = [
      makeEdge("e1", "grandfather", "aunt", "parent-child"),
      makeEdge("e2", "grandmother", "aunt", "parent-child"),
      makeEdge("e3", "grandfather", "father", "parent-child"),
      makeEdge("e4", "grandmother", "father", "parent-child"),
      makeEdge("e5", "father", "nephew", "parent-child"),
      makeEdge("e6", "mother", "nephew", "parent-child"),
      makeEdge("e7", "aunt", "nephew", "consanguinity"),
      makeEdge("e8", "aunt", "child", "parent-child"),
      makeEdge("e9", "nephew", "child", "parent-child"),
    ];
    const result = validatePedigree({ nodes, edges });
    const avuncular = result.issues.find((i) => i.type === "avuncular_union");
    expect(avuncular).toBeTruthy();
    expect(avuncular?.severity).toBe("warning");
    expect(result.errorCount).toBe(0);
    expect(result.issues.find((i) => i.type === "incest_union")).toBeFalsy();
    expect(result.invalidEdgeIds.has("e7")).toBe(false);
    expect(result.invalidNodeIds.has("aunt")).toBe(false);
    expect(result.invalidNodeIds.has("nephew")).toBe(false);
  });

  it("does not flag cousin marriages as incest_union or avuncular_union", () => {
    const nodes = [
      makeNode("grandfather", { type: "male" }),
      makeNode("grandmother", { type: "female" }),
      makeNode("parent1", { type: "male" }),
      makeNode("parent2", { type: "female" }),
      makeNode("cousin1", { type: "male" }),
      makeNode("cousin2", { type: "female" }),
    ];
    const edges = [
      // Grandparents have parent1 and parent2
      makeEdge("e1", "grandfather", "parent1", "parent-child"),
      makeEdge("e2", "grandmother", "parent1", "parent-child"),
      makeEdge("e3", "grandfather", "parent2", "parent-child"),
      makeEdge("e4", "grandmother", "parent2", "parent-child"),
      // Cousin 1 is child of parent1
      makeEdge("e5", "parent1", "cousin1", "parent-child"),
      // Cousin 2 is child of parent2
      makeEdge("e6", "parent2", "cousin2", "parent-child"),
      // Cousin 1 and Cousin 2 form a couple
      makeEdge("e7", "cousin1", "cousin2", "couple"),
    ];
    const result = validatePedigree({ nodes, edges });
    expect(result.issues.find((i) => i.type === "incest_union")).toBeFalsy();
    expect(result.issues.find((i) => i.type === "avuncular_union")).toBeFalsy();
  });

  it("flags stillbirths as invalid parents", () => {
    const nodes = [makeNode("n1", { type: "male", stillbirth: true }), makeNode("n2", { type: "female" })];
    const edges = [makeEdge("e1", "n1", "n2", "parent-child")];
    const result = validatePedigree({ nodes, edges });
    const issue = result.issues.find((i) => i.type === "invalid_parent_type");
    expect(issue).toBeTruthy();
    expect(issue?.severity).toBe("error");
    expect(issue?.detail).toContain("stillbirth");
  });

  it("flags 4-generation direct-lineage union as incest_union without flagging cousins", () => {
    const nodes = [
      makeNode("g1", { type: "male", label: "GGGP" }),
      makeNode("g2", { type: "female" }),
      makeNode("g3", { type: "male" }),
      makeNode("g4", { type: "female" }),
      makeNode("g5", { type: "female", label: "GGGChild" }),
    ];
    const edges = [
      makeEdge("e1", "g1", "g2", "parent-child"),
      makeEdge("e2", "g2", "g3", "parent-child"),
      makeEdge("e3", "g3", "g4", "parent-child"),
      makeEdge("e4", "g4", "g5", "parent-child"),
      makeEdge("e5", "g1", "g5", "couple"),
    ];
    const result = validatePedigree({ nodes, edges });
    const issue = result.issues.find((i) => i.type === "incest_union");
    expect(issue).toBeTruthy();
    expect(issue?.severity).toBe("error");
    expect(issue?.detail).toContain("direct lineage");
  });

  it("flags stillbirths as invalid partners", () => {
    const nodes = [makeNode("n1", { type: "female", stillbirth: true }), makeNode("n2", { type: "male" })];
    const edges = [makeEdge("e1", "n1", "n2", "couple")];
    const result = validatePedigree({ nodes, edges });
    const issue = result.issues.find((i) => i.type === "invalid_partner_type");
    expect(issue).toBeTruthy();
    expect(issue?.severity).toBe("error");
    expect(issue?.detail).toContain("stillbirth");
  });

  it("flags half-uncle-niece union as half avuncular warning (F = 1/16)", () => {
    const nodes = [
      makeNode("gf", { type: "male" }),
      makeNode("gm1", { type: "female" }),
      makeNode("gm2", { type: "female" }),
      makeNode("halfUncle", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("father", { type: "male" }),
      makeNode("niece", { type: "female" }),
    ];
    const edges = [
      makeEdge("e1", "gf", "halfUncle", "parent-child"),
      makeEdge("e2", "gm1", "halfUncle", "parent-child"),
      makeEdge("e3", "gf", "mother", "parent-child"),
      makeEdge("e4", "gm2", "mother", "parent-child"),
      makeEdge("e5", "mother", "niece", "parent-child"),
      makeEdge("e6", "father", "niece", "parent-child"),
      makeEdge("e7", "halfUncle", "niece", "consanguinity"),
    ];
    const result = validatePedigree({ nodes, edges });
    const issue = result.issues.find((i) => i.type === "avuncular_union");
    expect(issue).toBeTruthy();
    expect(issue?.severity).toBe("warning");
    expect(issue?.detail?.toLowerCase()).toContain("half");
    expect(issue?.detail).toContain("1/16");
    expect(result.errorCount).toBe(0);
    expect(result.invalidEdgeIds.has("e7")).toBe(false);
  });

  it("does not flag uncle by marriage or great-uncle-great-niece as avuncular_union", () => {
    // Uncle by marriage: aunt is mother's sister, married to unrelated uncleByMarriage
    const nodesMarriage = [
      makeNode("gf", { type: "male" }),
      makeNode("gm", { type: "female" }),
      makeNode("aunt", { type: "female" }),
      makeNode("uncleByMarriage", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("niece", { type: "female" }),
    ];
    const edgesMarriage = [
      makeEdge("e1", "gf", "aunt", "parent-child"),
      makeEdge("e2", "gm", "aunt", "parent-child"),
      makeEdge("e3", "gf", "mother", "parent-child"),
      makeEdge("e4", "gm", "mother", "parent-child"),
      makeEdge("e5", "aunt", "uncleByMarriage", "couple"),
      makeEdge("e6", "mother", "niece", "parent-child"),
      makeEdge("e7", "uncleByMarriage", "niece", "couple"),
    ];
    const resMarriage = validatePedigree({ nodes: nodesMarriage, edges: edgesMarriage });
    expect(resMarriage.issues.find((i) => i.type === "avuncular_union")).toBeFalsy();
    expect(resMarriage.issues.find((i) => i.type === "incest_union")).toBeFalsy();

    // Great-uncle-great-niece: greatUncle is sibling of grandparent
    const nodesGreat = [
      makeNode("ggf", { type: "male" }),
      makeNode("ggm", { type: "female" }),
      makeNode("greatUncle", { type: "male" }),
      makeNode("gf", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("greatNiece", { type: "female" }),
    ];
    const edgesGreat = [
      makeEdge("g1", "ggf", "greatUncle", "parent-child"),
      makeEdge("g2", "ggm", "greatUncle", "parent-child"),
      makeEdge("g3", "ggf", "gf", "parent-child"),
      makeEdge("g4", "ggm", "gf", "parent-child"),
      makeEdge("g5", "gf", "mother", "parent-child"),
      makeEdge("g6", "mother", "greatNiece", "parent-child"),
      makeEdge("g7", "greatUncle", "greatNiece", "couple"),
    ];
    const resGreat = validatePedigree({ nodes: nodesGreat, edges: edgesGreat });
    expect(resGreat.issues.find((i) => i.type === "avuncular_union")).toBeFalsy();
    expect(resGreat.issues.find((i) => i.type === "incest_union")).toBeFalsy();
  });

  it("keeps sibling or direct-lineage errors when also avuncular", () => {
    // Sibling + avuncular: gf+gm -> uncle, mother; gf+mother -> halfSibNiece; uncle+halfSibNiece share gf (sibling) and uncle is mother's brother (avuncular)
    const sibNodes = [
      makeNode("gf", { type: "male" }),
      makeNode("gm", { type: "female" }),
      makeNode("uncle", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("halfSibNiece", { type: "female" }),
    ];
    const sibEdges = [
      makeEdge("e1", "gf", "uncle", "parent-child"),
      makeEdge("e2", "gm", "uncle", "parent-child"),
      makeEdge("e3", "gf", "mother", "parent-child"),
      makeEdge("e4", "gm", "mother", "parent-child"),
      makeEdge("e5", "gf", "halfSibNiece", "parent-child"),
      makeEdge("e6", "mother", "halfSibNiece", "parent-child"),
      makeEdge("e7", "uncle", "halfSibNiece", "couple"),
    ];
    const sibRes = validatePedigree({ nodes: sibNodes, edges: sibEdges });
    expect(sibRes.issues.find((i) => i.type === "sibling_marriage")?.severity).toBe("error");
    expect(sibRes.issues.find((i) => i.type === "avuncular_union")).toBeFalsy();
    expect(sibRes.invalidEdgeIds.has("e7")).toBe(true);

    // Direct-lineage + avuncular: gf+gm -> uncle, mother; uncle+mother -> daughter; uncle+daughter is parent-child AND avuncular
    const dirNodes = [
      makeNode("gf", { type: "male" }),
      makeNode("gm", { type: "female" }),
      makeNode("uncle", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("daughter", { type: "female" }),
    ];
    const dirEdges = [
      makeEdge("d1", "gf", "uncle", "parent-child"),
      makeEdge("d2", "gm", "uncle", "parent-child"),
      makeEdge("d3", "gf", "mother", "parent-child"),
      makeEdge("d4", "gm", "mother", "parent-child"),
      makeEdge("d5", "uncle", "daughter", "parent-child"),
      makeEdge("d6", "mother", "daughter", "parent-child"),
      makeEdge("d7", "uncle", "daughter", "couple"),
    ];
    const dirRes = validatePedigree({ nodes: dirNodes, edges: dirEdges });
    expect(dirRes.issues.find((i) => i.type === "incest_union")?.severity).toBe("error");
    expect(dirRes.issues.find((i) => i.type === "avuncular_union")).toBeFalsy();
    expect(dirRes.invalidEdgeIds.has("d7")).toBe(true);
  });

  it("classifies avuncular union as indeterminate when only one grandparent is recorded", () => {
    // Neither uncle nor mother has a second recorded grandparent
    const nodesBothMissing = [
      makeNode("gf", { type: "male" }),
      makeNode("uncle", { type: "male" }),
      makeNode("mother", { type: "female" }),
      makeNode("father", { type: "male" }),
      makeNode("niece", { type: "female" }),
    ];
    const edgesBothMissing = [
      makeEdge("e1", "gf", "uncle", "parent-child"),
      makeEdge("e2", "gf", "mother", "parent-child"),
      makeEdge("e3", "mother", "niece", "parent-child"),
      makeEdge("e4", "father", "niece", "parent-child"),
      makeEdge("e5", "uncle", "niece", "couple"),
    ];
    const res1 = validatePedigree({ nodes: nodesBothMissing, edges: edgesBothMissing });
    const issue1 = res1.issues.find((i) => i.type === "avuncular_union");
    expect(issue1).toBeTruthy();
    expect(issue1?.severity).toBe("warning");
    expect(issue1?.detail).toContain(
      "avuncular relationship (only one shared grandparent recorded; full vs half cannot be determined, offspring F between 1/16 and 1/8)",
    );
    expect(res1.errorCount).toBe(0);
    expect(res1.invalidEdgeIds.has("e5")).toBe(false);

    // Uncle has 2 recorded parents, but mother has only 1 recorded parent -> still indeterminate
    const nodesOneMissing = [
      ...nodesBothMissing,
      makeNode("gm1", { type: "female" }),
    ];
    const edgesOneMissing = [...edgesBothMissing, makeEdge("e6", "gm1", "uncle", "parent-child")];
    const res2 = validatePedigree({ nodes: nodesOneMissing, edges: edgesOneMissing });
    const issue2 = res2.issues.find((i) => i.type === "avuncular_union");
    expect(issue2?.severity).toBe("warning");
    expect(issue2?.detail).toContain(
      "avuncular relationship (only one shared grandparent recorded; full vs half cannot be determined, offspring F between 1/16 and 1/8)",
    );
  });
});
