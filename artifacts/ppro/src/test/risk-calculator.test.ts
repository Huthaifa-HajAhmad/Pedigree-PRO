import { describe, it, expect } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";

function makeNode(
  id: string,
  type: "male" | "female" | "unknown",
  affected = false,
  carrier = false,
  label?: string,
  interview?: { statusUnknown?: boolean },
) {
  return interview ? { id, type, affected, carrier, label, interview } : { id, type, affected, carrier, label };
}

function makeEdge(
  sourceId: string,
  targetId: string,
  type: "couple" | "parent-child" | "consanguinity" = "parent-child",
) {
  return { type, sourceId, targetId };
}

describe("Risk Calculator - Autosomal Dominant (AD)", () => {
  it("computes risk when the index node is affected", () => {
    const nodes = [
      makeNode("index", "male", true),
      makeNode("father", "male", true),
      makeNode("mother", "female", false),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "AD");
    expect(result.confidence).toBe("strong");

    const childRisk = result.entries.find((e) => e.label.includes("child"));
    const siblingRisk = result.entries.find((e) => e.label.includes("sibling"));

    expect(childRisk?.value).toBe(0.5);
    expect(siblingRisk?.value).toBe(0.5); // parent is affected
  });

  it("computes risk when index node is unaffected but parent is affected", () => {
    const nodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", true),
      makeNode("mother", "female", false),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "AD");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    const childRisk = result.entries.find((e) => e.label.includes("child"));

    expect(affectedRisk?.value).toBe(0.5);
    expect(childRisk?.value).toBe(0.5);
  });

  it("computes risk when index node has affected siblings but parents are unaffected", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AD");
    expect(result.confidence).toBe("inferred");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.25);
  });

  it("computes elevated sibling risk when index is affected and siblings are affected", () => {
    const nodes = [
      makeNode("index", "male", true),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AD");
    const siblingRisk = result.entries.find((e) => e.label.includes("sibling"));
    expect(siblingRisk?.value).toBe(0.5); // parent carries variant with reduced penetrance
  });

  it("computes risk with no relatives affected", () => {
    const nodes = [makeNode("index", "male", false)];
    const result = computeRisk(nodes, [], "index", "AD");
    expect(result.confidence).toBe("assumed");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.01);
  });

  it("does not under-state AD risk as 0.25 when an affected sibling exists and a parent has statusUnknown", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AD");
    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.5);
    expect(result.basis.join(" ")).toMatch(/unknown/i);
    expect(result.mathSteps?.join(" ")).not.toMatch(/unaffected parents/i);
  });

  it("keeps 0.25 AD reduced-penetrance estimate when affected half-sibling shares only the known-unaffected parent", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false), // known unaffected, shared with maternal half-sib
      makeNode("otherFather", "male", false),
      makeNode("maternalHalfSib", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("otherFather", "maternalHalfSib"),
      makeEdge("mother", "maternalHalfSib"),
    ];

    const result = computeRisk(nodes, edges, "index", "AD");
    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.25);
    expect(result.basis.join(" ")).toMatch(/reduced penetrance/i);
    expect(result.mathSteps?.join(" ")).toMatch(/reduced penetrance \/ germline mosaicism/i);

    // Conversely, a paternal half-sibling sharing the unknown-status father DOES trigger 0.5
    const patNodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false),
      makeNode("otherMother", "female", false),
      makeNode("paternalHalfSib", "female", true),
    ];
    const patEdges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "paternalHalfSib"),
      makeEdge("otherMother", "paternalHalfSib"),
    ];
    const patRes = computeRisk(patNodes, patEdges, "index", "AD");
    expect(patRes.entries.find((e) => e.label.includes("affected"))?.value).toBe(0.5);
  });
});

describe("Risk Calculator - Autosomal Recessive (AR)", () => {
  const POP_CARRIER = 1 / 50;

  it("computes risk when index node is affected", () => {
    const nodes = [makeNode("index", "female", true)];
    const result = computeRisk(nodes, [], "index", "AR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label === "Individual is affected");
    const childCarrierRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("carrier"));
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));

    expect(affectedRisk?.value).toBe(1);
    expect(childCarrierRisk?.value).toBe(0.5);
    expect(childAffectedRisk?.value).toBe(0.5 * POP_CARRIER);
  });

  it("computes risk when index node is a confirmed carrier", () => {
    const nodes = [makeNode("index", "male", false, true)];
    const result = computeRisk(nodes, [], "index", "AR");
    expect(result.confidence).toBe("strong");

    const carrierRisk = result.entries.find((e) => e.label === "Individual is a carrier");
    const childCarrierRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("carrier"));
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));

    expect(carrierRisk?.value).toBe(1);
    expect(childCarrierRisk?.value).toBe(0.5);
    expect(childAffectedRisk?.value).toBe(0.25 * POP_CARRIER);
  });

  it("computes risk when both parents are confirmed carriers", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true),
      makeNode("mother", "female", false, true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "AR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    const carrierRisk = result.entries.find((e) => e.label.includes("carrier"));
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));

    expect(affectedRisk?.value).toBe(0.25);
    expect(carrierRisk?.value).toBe(2 / 3);
    expect(childAffectedRisk?.value).toBe((2 / 3) * 0.25 * POP_CARRIER);
  });

  it("computes risk when parents are obligate carriers due to affected siblings", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.25);
  });

  it("correctly distinguishes half-siblings from full siblings for carrier inference", () => {
    // Affected half-sibling sharing only the mother
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("halfSibling", "female", true),
      makeNode("otherFather", "male", false),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("otherFather", "halfSibling"),
      makeEdge("mother", "halfSibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    expect(result.confidence).toBe("strong");

    const carrierRisk = result.entries.find((e) => e.label.includes("individual is a carrier"));
    const affectedRisk = result.entries.find((e) => e.label.includes("individual is affected"));
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));

    expect(carrierRisk?.value).toBe(0.5); // 50% chance of being carrier from mother
    expect(affectedRisk?.value).toBe(0); // cannot be affected as father is population default
    expect(childAffectedRisk?.value).toBe(0.5 * 0.25 * POP_CARRIER);
  });

  it("computes elevated risk for child of consanguineous first-cousin parents", () => {
    // Pedigree where parents of index are first cousins (sharing grandparents)
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("grandfather", "male", false),
      makeNode("grandmother", "female", false),
      makeNode("uncle1", "male", false),
      makeNode("uncle2", "male", false),
    ];
    const edges = [
      // Grandparents to uncles (parents of the cousin parents)
      makeEdge("grandfather", "uncle1"),
      makeEdge("grandmother", "uncle1"),
      makeEdge("grandfather", "uncle2"),
      makeEdge("grandmother", "uncle2"),
      // Uncles to parents
      makeEdge("uncle1", "father"),
      makeEdge("uncle2", "mother"),
      // Parents to index
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label.includes("individual is affected"));
    const carrierRisk = result.entries.find((e) => e.label.includes("individual is a carrier"));

    // F = 1/16 = 0.0625 for first cousins; Pc = 0.02 => q = (1 - sqrt(0.96)) / 2 ~= 0.01010205
    // P(aa) = q^2*(1-F) + q*F ~= 0.00072705; P(Aa) = 2pq*(1-F) = 0.02 * 0.9375 = 0.01875
    expect(affectedRisk?.value).toBeCloseTo(0.00072705, 6);
    expect(carrierRisk?.value).toBeCloseTo(0.01875, 6);
    expect(carrierRisk!.value).toBeLessThan(POP_CARRIER);
  });

  it("does not discard affected risk when one parent is obligate carrier and other has 2/3 sibling risk", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // confirmed carrier (1.0)
      makeNode("mother", "female", false),
      makeNode("m_gf", "male", false),
      makeNode("m_gm", "female", false),
      makeNode("m_uncle", "male", true), // affected brother of mother -> mother has 2/3 carrier risk
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label.includes("individual is affected"));
    const carrierRisk = result.entries.find((e) => e.label.includes("individual is a carrier"));
    expect(affectedRisk?.value).toBeCloseTo(1 / 6, 6);
    expect(carrierRisk?.value).toBeCloseTo(0.6, 6);
  });

  it("computes elevated offspring risk for a confirmed carrier married to a first cousin", () => {
    const nodes = [
      makeNode("index", "male", false, true),
      makeNode("partner", "female", false),
      makeNode("gp1", "male", false),
      makeNode("gp2", "female", false),
      makeNode("u1", "male", false),
      makeNode("u2", "female", false),
    ];
    const edges = [
      makeEdge("gp1", "u1"),
      makeEdge("gp2", "u1"),
      makeEdge("gp1", "u2"),
      makeEdge("gp2", "u2"),
      makeEdge("u1", "index"),
      makeEdge("u2", "partner"),
      makeEdge("index", "partner", "couple"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const childAffected = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    // F = 1/16; P(partner carrier | IBD + pop) = 2*(1/16) + (14/16)*0.02 = 0.1425; child affected = 0.25 * 0.1425
    expect(childAffected?.value).toBeCloseTo(0.25 * (2 / 16 + (14 / 16) * POP_CARRIER), 6);
  });

  it("keeps all risk probabilities bounded in [0, 1] even at extreme carrier rates", () => {
    const nodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("gp1", "male", false),
      makeNode("gp2", "female", false),
    ];
    const edges = [
      makeEdge("gp1", "father"),
      makeEdge("gp2", "father"),
      makeEdge("gp1", "mother"),
      makeEdge("gp2", "mother"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];
    const result = computeRisk(nodes, edges, "index", "AR", 0.5);
    for (const item of result.entries) {
      expect(item.value).toBeGreaterThanOrEqual(0);
      expect(item.value).toBeLessThanOrEqual(1);
    }
  });

  it("supports custom carrier rates", () => {
    const nodes = [makeNode("index", "male", false)];
    const customRate = 1 / 100;
    const result = computeRisk(nodes, [], "index", "AR", customRate);
    const affectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    expect(affectedRisk?.value).toBeCloseTo(customRate * customRate * 0.25, 7);
  });

  it("omits 2/3 unaffected carrier reduction when obligate-carrier parents have an index node with statusUnknown", () => {
    const nodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label === "Risk individual is a carrier");
    expect(affectedRisk?.value).toBe(0.25);
    expect(carrierRisk?.value).toBe(0.5);
    expect(result.entries.some((e) => e.label.includes("(given unaffected)"))).toBe(false);
  });

  it("treats parent with affected sibling and statusUnknown as 1/2 transmit (1/4 AA, 1/2 Aa, 1/4 aa)", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // confirmed carrier (Aa -> transmits 1/2)
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("m_gf", "male", false),
      makeNode("m_gm", "female", false),
      makeNode("m_uncle", "male", true), // affected sibling of mother -> mother prior 1/4 AA, 1/2 Aa, 1/4 aa => transmits 1/2
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label.includes("individual is a carrier"));
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    expect(affectedRisk?.value).toBeCloseTo(0.25, 6);
    // Index is confirmed unaffected: priorAa = 0.5, prioraa = 0.25 => P(Aa | unaffected) = 0.5 / 0.75 = 2/3
    expect(carrierRisk?.value).toBeCloseTo(2 / 3, 6);
    expect(childAffectedRisk?.value).toBeCloseTo((2 / 3) * 0.25 * POP_CARRIER, 6);
    expect(result.basis.some((b) => /mother.*obligate carrier/i.test(b))).toBe(false);
  });

  it("includes aa transmission (1.0) in offspring risk when obligate-carrier parents have statusUnknown index", () => {
    const nodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", false),
      makeNode("mother", "female", false),
      makeNode("sibling", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sibling"),
      makeEdge("mother", "sibling"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    // P(index transmits a) = 1/2 * 1/2 + 1/4 * 1 = 1/2; offspring = 1/2 * (Pc * 1/2) = 0.25 * Pc
    expect(childAffectedRisk?.value).toBeCloseTo(0.25 * POP_CARRIER, 6);
  });

  it("skips unaffected conditioning in p0Prob > 0 && p1Prob > 0 branch when index has statusUnknown", () => {
    const nodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", false, true), // 1.0
      makeNode("mother", "female", false), // 2/3 from affected brother
      makeNode("m_gf", "male", false),
      makeNode("m_gm", "female", false),
      makeNode("m_uncle", "male", true),
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label === "Risk individual is a carrier");
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    expect(affectedRisk?.value).toBeCloseTo(1 / 6, 6);
    // priorCarrier = 0.5 + 1/3 - 2*(1/6) = 0.5 (not conditioned to 0.6)
    expect(carrierRisk?.value).toBeCloseTo(0.5, 6);
    // P(index transmits a) = 0.5 * 0.5 + 1/6 * 1 = 5/12; offspring = (5/12) * 0.5 * Pc = (5/24) * Pc
    expect(childAffectedRisk?.value).toBeCloseTo((5 / 24) * POP_CARRIER, 6);
    expect(result.entries.some((e) => e.label.includes("(given unaffected)"))).toBe(false);
  });

  it("skips unaffected conditioning in single-parent-carrier consanguineous branch when index has statusUnknown", () => {
    const nodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", false, true), // confirmed carrier (1.0)
      makeNode("mother", "female", false),
      makeNode("gp1", "male", false),
      makeNode("gp2", "female", false),
      makeNode("u1", "male", false),
      makeNode("u2", "female", false),
    ];
    const edges = [
      makeEdge("gp1", "u1"),
      makeEdge("gp2", "u1"),
      makeEdge("gp1", "u2"),
      makeEdge("gp2", "u2"),
      makeEdge("u1", "father"),
      makeEdge("u2", "mother"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label === "Risk individual is a carrier");
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    const expectedOtherProb = 2 / 16 + (14 / 16) * POP_CARRIER;
    const expectedAffected = 0.25 * expectedOtherProb;
    // priorCarrier = 0.5 (not divided by 1 - affectedRisk)
    expect(affectedRisk?.value).toBeCloseTo(expectedAffected, 6);
    expect(carrierRisk?.value).toBeCloseTo(0.5, 6);
    // P(index transmits a) = 0.5 * 0.5 + expectedAffected * 1 = 0.25 * (1 + expectedOtherProb)
    expect(childAffectedRisk?.value).toBeCloseTo(0.25 * (1 + expectedOtherProb) * 0.5 * POP_CARRIER, 6);
    expect(result.entries.some((e) => e.label.includes("(given unaffected)"))).toBe(false);
  });

  it("includes aa transmission in single-parent statusUnknown branch (knownProb < 1, F = 0)", () => {
    const nodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", false), // unrelated pop baseline
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("m_gf", "male", false),
      makeNode("m_gm", "female", false),
      makeNode("m_uncle", "male", true), // mother transmits 1/2 (1/4 AA, 1/2 Aa, 1/4 aa)
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];

    const result = computeRisk(nodes, edges, "index", "AR");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label === "Risk individual is a carrier");
    const childAffectedRisk = result.entries.find((e) => e.label.includes("child") && e.label.includes("affected"));
    // t0 = 0.5, t1 = 0.5*Pc => P(aa) = 0.25*Pc, P(Aa) = 0.5 + 0.5*Pc - 2*(0.25*Pc) = 0.5
    expect(affectedRisk?.value).toBeCloseTo(0.25 * POP_CARRIER, 6);
    expect(carrierRisk?.value).toBeCloseTo(0.5, 6);
    // P(index transmits a) = 0.5 * 0.5 + 0.25 * Pc = 0.25 + 0.25 * Pc
    expect(childAffectedRisk?.value).toBeCloseTo((0.25 + 0.25 * POP_CARRIER) * 0.5 * POP_CARRIER, 6);
  });

  it("lets affected: true override statusUnknown: true for index and parent in AR", () => {
    const indexNodes = [makeNode("index", "female", true, false, "Index", { statusUnknown: true })];
    const indexRes = computeRisk(indexNodes, [], "index", "AR");
    expect(indexRes.entries.find((e) => e.label === "Individual is affected")?.value).toBe(1);
    expect(indexRes.entries.find((e) => e.label.includes("child") && e.label.includes("affected"))?.value).toBeCloseTo(
      0.5 * POP_CARRIER,
      6,
    );

    const parentNodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", true, false, "Father", { statusUnknown: true }), // affected (aa) -> transmits 1.0
      makeNode("mother", "female", false, true), // carrier (Aa) -> transmits 0.5
    ];
    const parentEdges = [makeEdge("father", "index"), makeEdge("mother", "index")];
    const parentRes = computeRisk(parentNodes, parentEdges, "index", "AR");
    expect(parentRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.5, 6);
    expect(parentRes.entries.find((e) => e.label.includes("individual is a carrier"))?.value).toBeCloseTo(1.0, 6);
  });

  it("pins intentional AR Mendelian fixes: aa x Aa child (1/2 affected, 1.0 carrier) and unaffected parent of two carrier grandparents (2/3)", () => {
    // 1. Affected (aa) father + carrier (Aa) mother without statusUnknown
    const aaNodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", true), // aa -> transmits 1.0
      makeNode("mother", "female", false, true), // Aa -> transmits 0.5
    ];
    const aaRes = computeRisk(aaNodes, [makeEdge("father", "index"), makeEdge("mother", "index")], "index", "AR");
    expect(aaRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.5, 6);
    expect(aaRes.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      1.0,
      6,
    );

    // 2. Unaffected mother with two carrier grandparents -> mother carrier prob 2/3 -> transmits 1/3
    const gpNodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // Aa -> transmits 0.5
      makeNode("mother", "female", false),
      makeNode("m_gf", "male", false, true),
      makeNode("m_gm", "female", false, true),
    ];
    const gpEdges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];
    const gpRes = computeRisk(gpNodes, gpEdges, "index", "AR");
    // P(index affected) = (1/3) * 0.5 = 1/6; P(index carrier | unaffected) = 0.5 / (5/6) = 0.6
    expect(gpRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(1 / 6, 6);
    expect(gpRes.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      0.6,
      6,
    );
  });

  it("does not emit contradictory grandparent 50% lines when affected child overrides parent to obligate carrier", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother"),
      makeNode("m_gm", "female", false, true), // 50% carrier risk from grandparent alone
      makeNode("sib", "female", true), // affected child -> overrides mother to obligate carrier
    ];
    const edges = [
      makeEdge("m_gm", "mother"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sib"),
      makeEdge("mother", "sib"),
    ];
    const res = computeRisk(nodes, edges, "index", "AR");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.25, 6);
    expect(res.basis.some((b) => /50% carrier risk/i.test(b))).toBe(false);
    expect(res.mathSteps?.some((s) => /P\(Mother carrier\) = 0\.5/i.test(s))).toBe(false);
  });

  it("never downgrades a parent with two affected grandparents (aa, transmit 1.0) when an affected child is present", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // Aa -> transmits 0.5
      makeNode("mother", "female", false, false, "Mother"), // both parents affected -> aa (transmits 1.0)
      makeNode("m_gf", "male", true),
      makeNode("m_gm", "female", true),
      makeNode("sib", "female", true), // affected sibling
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sib"),
      makeEdge("mother", "sib"),
    ];
    const res = computeRisk(nodes, edges, "index", "AR");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.5, 6);
    expect(res.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      1.0,
      6,
    );
  });

  it("keeps full-sibling 2/3 parent prior when only one grandparent is recorded (does not mislabel as half-sibling)", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // Aa -> transmits 0.5
      makeNode("mother", "female", false, false, "Mother"),
      makeNode("m_gf", "male", false), // only one grandparent recorded
      makeNode("m_uncle", "male", true), // affected sibling of mother sharing only m_gf
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];
    const res = computeRisk(nodes, edges, "index", "AR");
    // Mother keeps 2/3 carrier risk -> transmits 1/3 => index affected = 1/6, carrier (unaffected) = 0.6
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(1 / 6, 6);
    expect(res.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      0.6,
      6,
    );
    expect(res.basis.some((b) => /half-sibling/i.test(b))).toBe(false);
    expect(res.basis.join(" ")).toContain("only one shared grandparent recorded");

    // When both mother and half-uncle DO have two recorded parents and share only one -> true half-sibling (0.5 carrier -> 0.25 transmit)
    const halfNodes = [...nodes, makeNode("m_gm1", "female", false), makeNode("m_gm2", "female", false)];
    const halfEdges = [...edges, makeEdge("m_gm1", "mother"), makeEdge("m_gm2", "m_uncle")];
    const halfRes = computeRisk(halfNodes, halfEdges, "index", "AR");
    expect(halfRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.125, 6);
    expect(halfRes.basis.some((b) => /half-sibling/i.test(b))).toBe(true);
  });

  it("treats unknown-status parent with 1 affected grandparent and affected full sibling as 3/4 transmit (aa x Aa)", () => {
    // GP1 is affected (aa); affected full sibling proves GP2 is obligate carrier (Aa).
    // From aa x Aa, unknown-status parent is 1/2 Aa + 1/2 aa => transmits a with 0.5*0.5 + 0.5 = 0.75.
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true), // Aa -> transmits 0.5
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("m_gf", "male", true), // aa
      makeNode("m_gm", "female", false), // obligate Aa via m_uncle
      makeNode("m_uncle", "male", true),
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
    ];
    const res = computeRisk(nodes, edges, "index", "AR");
    // P(index affected) = 0.75 * 0.5 = 0.375; P(index carrier | unaffected) = 0.5 / 0.625 = 0.8
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.375, 6);
    expect(res.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      0.8,
      6,
    );
  });

  it("generalises Bayesian update for k >= 2 affected children: L(Aa)=(1/2)^k, L(aa)=1", () => {
    // Mother (statusUnknown) has affected full sibling -> prior P(Aa)=1/2, P(aa)=1/4.
    // Mother and carrier father (Aa, transmits 0.5) have k=2 affected children (sib1, sib2).
    // Posterior given k=2 affected children:
    //   w(Aa) = (1/2) * (1/2)^2 = 1/8, w(aa) = (1/4) * 1^2 = 2/8, Z = 3/8
    //   P(Mother Aa | k=2) = 1/3, P(Mother aa | k=2) = 2/3
    //   P(Mother transmits a) = 0.5 * (1/3) + 2/3 = 5/6
    // With father (transmits 0.5): P(index affected) = 5/12, P(index carrier | unaffected) = 6/7.
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false, true),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("m_gf", "male", false),
      makeNode("m_gm", "female", false),
      makeNode("m_uncle", "male", true),
      makeNode("sib1", "female", true),
      makeNode("sib2", "male", true),
    ];
    const edges = [
      makeEdge("m_gf", "mother"),
      makeEdge("m_gm", "mother"),
      makeEdge("m_gf", "m_uncle"),
      makeEdge("m_gm", "m_uncle"),
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sib1"),
      makeEdge("mother", "sib1"),
      makeEdge("father", "sib2"),
      makeEdge("mother", "sib2"),
    ];
    const res = computeRisk(nodes, edges, "index", "AR");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(5 / 12, 6);
    expect(res.entries.find((e) => e.label === "Risk individual is a carrier (given unaffected)")?.value).toBeCloseTo(
      6 / 7,
      6,
    );

    // For k=3 affected children: w(Aa) = (1/2)*(1/8) = 1/16, w(aa) = 4/16 => P(Aa)=1/5, P(aa)=4/5 => transmit=0.9 => affected=0.45
    const res3 = computeRisk(
      [...nodes, makeNode("sib3", "female", true)],
      [...edges, makeEdge("father", "sib3"), makeEdge("mother", "sib3")],
      "index",
      "AR",
    );
    expect(res3.entries.find((e) => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.45, 6);
  });

  it("computes 0.5*Pc offspring risk when both parents transmit with probability 1 (aa x aa)", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", true),
      makeNode("mother", "female", true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const res = computeRisk(nodes, edges, "index", "AR");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(1);
    expect(res.entries.find((e) => e.label.includes("individual is a carrier"))?.value).toBe(0);
    expect(res.entries.find((e) => e.label.includes("child") && e.label.includes("affected"))?.value).toBeCloseTo(
      0.5 * POP_CARRIER,
      6,
    );

    const unknownNodes = [
      makeNode("index", "male", false, false, "Index", { statusUnknown: true }),
      makeNode("father", "male", true),
      makeNode("mother", "female", true),
    ];
    const unknownRes = computeRisk(unknownNodes, edges, "index", "AR");
    expect(unknownRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(1);
    expect(unknownRes.entries.find((e) => e.label === "Risk individual is a carrier")?.value).toBe(0);
    expect(
      unknownRes.entries.find((e) => e.label.includes("child") && e.label.includes("affected"))?.value,
    ).toBeCloseTo(0.5 * POP_CARRIER, 6);
  });
});

describe("Risk Calculator - X-Linked Recessive (XLR)", () => {
  it("computes risk for affected male", () => {
    const nodes = [makeNode("index", "male", true)];
    const result = computeRisk(nodes, [], "index", "XLR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label === "Individual is affected");
    const daughterRisk = result.entries.find((e) => e.label.includes("daughters"));
    const sonRisk = result.entries.find((e) => e.label.includes("Sons"));

    expect(affectedRisk?.value).toBe(1);
    expect(daughterRisk?.value).toBe(1);
    expect(sonRisk?.value).toBe(0);
    expect(sonRisk?.percent).toBe("0%");
  });

  it("computes risk for confirmed female carrier", () => {
    const nodes = [makeNode("index", "female", false, true)];
    const result = computeRisk(nodes, [], "index", "XLR");
    expect(result.confidence).toBe("strong");

    const carrierRisk = result.entries.find((e) => e.label === "Individual is a carrier");
    const sonRisk = result.entries.find((e) => e.label.includes("son"));
    const daughterRisk = result.entries.find((e) => e.label.includes("daughter"));

    expect(carrierRisk?.value).toBe(1);
    expect(sonRisk?.value).toBe(0.5);
    expect(daughterRisk?.value).toBe(0.5);
  });

  it("computes risk for male with carrier mother", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "XLR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.5);
  });

  it("infers mother is carrier from maternal half-brothers but NOT from paternal half-brothers", () => {
    // Maternal half-brother is affected
    const nodesMaternal = [
      makeNode("index", "male", false),
      makeNode("mother", "female", false),
      makeNode("father", "male", false),
      makeNode("maternalHalfBrother", "male", true),
      makeNode("otherFather", "male", false),
    ];
    const edgesMaternal = [
      makeEdge("mother", "index"),
      makeEdge("father", "index"),
      makeEdge("mother", "maternalHalfBrother"),
      makeEdge("otherFather", "maternalHalfBrother"),
    ];

    const resultMaternal = computeRisk(nodesMaternal, edgesMaternal, "index", "XLR");
    const affectedRiskMaternal = resultMaternal.entries.find((e) => e.label.includes("affected"));
    expect(affectedRiskMaternal?.value).toBe(0.5);

    // Paternal half-brother is affected
    const nodesPaternal = [
      makeNode("index", "male", false),
      makeNode("mother", "female", false),
      makeNode("father", "male", false),
      makeNode("paternalHalfBrother", "male", true),
      makeNode("otherMother", "female", false),
    ];
    const edgesPaternal = [
      makeEdge("mother", "index"),
      makeEdge("father", "index"),
      makeEdge("otherMother", "paternalHalfBrother"),
      makeEdge("father", "paternalHalfBrother"),
    ];

    const resultPaternal = computeRisk(nodesPaternal, edgesPaternal, "index", "XLR");
    const affectedRiskPaternal = resultPaternal.entries.find((e) => e.label.includes("affected"));
    expect(affectedRiskPaternal?.value).toBe(0.001);
  });

  it("infers XLR carrier status from affected maternal grandfather", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("mother", "female", false),
      makeNode("father", "male", false),
      makeNode("grandfather", "male", true),
      makeNode("grandmother", "female", false),
    ];
    const edges = [
      makeEdge("mother", "index"),
      makeEdge("father", "index"),
      makeEdge("grandfather", "mother"),
      makeEdge("grandmother", "mother"),
    ];

    const result = computeRisk(nodes, edges, "index", "XLR");
    const affectedRisk = result.entries.find((e) => e.label.includes("affected"));
    expect(affectedRisk?.value).toBe(0.5); // mother obligate carrier from grandfather
  });

  it("computes XLR dual parents risk for female index", () => {
    const nodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", true),
      makeNode("mother", "female", false, true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "XLR");
    expect(result.confidence).toBe("strong");

    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    const carrierRisk = result.entries.find((e) => e.label === "Risk individual is a carrier");

    expect(affectedRisk?.value).toBe(0.5);
    expect(carrierRisk?.value).toBe(0.5);
  });

  it("computes XLR mathematically weighted unknown sex risks", () => {
    const nodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "XLR");
    const combinedRisk = result.entries.find((e) => e.label === "Risk child is carrier or affected");
    expect(combinedRisk?.value).toBe(0.5);
  });
});

describe("Risk Calculator - X-Linked Dominant (XLD)", () => {
  it("computes risk for affected male", () => {
    const nodes = [makeNode("index", "male", true)];
    const result = computeRisk(nodes, [], "index", "XLD");
    expect(result.confidence).toBe("strong");

    const daughterRisk = result.entries.find((e) => e.label.includes("daughters"));
    const sonRisk = result.entries.find((e) => e.label.includes("Sons"));

    expect(daughterRisk?.value).toBe(1);
    expect(sonRisk?.value).toBe(0);
    expect(sonRisk?.percent).toBe("0%");
  });

  it("computes risk for affected female", () => {
    const nodes = [makeNode("index", "female", true)];
    const result = computeRisk(nodes, [], "index", "XLD");
    expect(result.confidence).toBe("strong");

    const daughterRisk = result.entries.find((e) => e.label.includes("daughter"));
    const sonRisk = result.entries.find((e) => e.label.includes("son"));

    expect(daughterRisk?.value).toBe(0.5);
    expect(sonRisk?.value).toBe(0.5);
  });

  it("computes XLD mathematically weighted unknown sex risks for double affected parents", () => {
    const nodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", true),
      makeNode("mother", "female", true),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "XLD");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    expect(affectedRisk?.value).toBe(0.75);
  });

  it("does not treat statusUnknown mother as unaffected (P=0) for male in XLD", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
    ];
    const edges = [makeEdge("father", "index"), makeEdge("mother", "index")];

    const result = computeRisk(nodes, edges, "index", "XLD");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    expect(affectedRisk?.value).toBeGreaterThan(0);
    expect(result.confidence).not.toBe("strong");
    expect(result.basis.join(" ")).toMatch(/unknown/i);
    expect(result.mathSteps?.join(" ")).not.toMatch(/normal X/i);
  });

  it("uses conservative 0.5 XLD risk for male with statusUnknown mother and affected sibling sharing this mother", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("sister", "female", true),
    ];
    const edges = [
      makeEdge("father", "index"),
      makeEdge("mother", "index"),
      makeEdge("father", "sister"),
      makeEdge("mother", "sister"),
    ];

    const result = computeRisk(nodes, edges, "index", "XLD");
    const affectedRisk = result.entries.find((e) => e.label === "Risk individual is affected");
    expect(affectedRisk?.value).toBe(0.5);
    expect(result.confidence).toBe("inferred");
    expect(result.basis.join(" ")).toMatch(/unknown/i);
    expect(result.basis.join(" ").toLowerCase()).toContain("affected sibling sharing this mother");
    expect(result.basis.join(" ").toLowerCase()).not.toContain("maternal sibling");
    expect(result.basis.join(" ")).toContain("up to 50% if inherited from the mother");
  });

  it("distinguishes no mother recorded vs mother statusUnknown in XLD male baseline wording", () => {
    const noMotherNodes = [makeNode("index", "male", false), makeNode("father", "male", true)];
    const noMotherRes = computeRisk(noMotherNodes, [makeEdge("father", "index")], "index", "XLD");
    expect(noMotherRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(noMotherRes.confidence).toBe("assumed");
    expect(noMotherRes.basis.join(" ")).toContain(
      "Mother is not recorded — maternal X-linked dominant transmission cannot be excluded (assumed 1% baseline; a father's X is not passed to sons)",
    );

    const unknownMotherNodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
    ];
    const unknownMotherRes = computeRisk(
      unknownMotherNodes,
      [makeEdge("father", "index"), makeEdge("mother", "index")],
      "index",
      "XLD",
    );
    expect(unknownMotherRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(unknownMotherRes.confidence).toBe("assumed");
    expect(unknownMotherRes.basis.join(" ")).toContain(
      "Cannot be reliably estimated: mother's status unknown (assumed 1% baseline)",
    );
  });

  it("excludes affected sisters explained by an affected father in XLD sibling check, but keeps affected brothers", () => {
    const sisterByAffectedFather = [
      makeNode("index", "male", false),
      makeNode("father", "male", true), // explains affected sister
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("sister", "female", true),
    ];
    const sisterRes = computeRisk(
      sisterByAffectedFather,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "sister"),
        makeEdge("mother", "sister"),
      ],
      "index",
      "XLD",
    );
    expect(sisterRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(sisterRes.confidence).toBe("assumed");

    // Affected half-sister whose own father is affected is also explained by her father
    const halfSisterByOtherAffectedFather = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("otherFather", "male", true),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("halfSister", "female", true),
    ];
    const halfSisRes = computeRisk(
      halfSisterByOtherAffectedFather,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("otherFather", "halfSister"),
        makeEdge("mother", "halfSister"),
      ],
      "index",
      "XLD",
    );
    expect(halfSisRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(halfSisRes.confidence).toBe("assumed");

    // Affected brother is NOT explained by affected father -> still implicates unknown-status mother (0.5)
    const brotherWithAffectedFather = [
      makeNode("index", "male", false),
      makeNode("father", "male", true),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("brother", "male", true),
    ];
    const broRes = computeRisk(
      brotherWithAffectedFather,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "brother"),
        makeEdge("mother", "brother"),
      ],
      "index",
      "XLD",
    );
    expect(broRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(broRes.confidence).toBe("inferred");
  });

  it("mirrors XLD unknown-parent + affected-sibling check for unaffected daughters and excludes father-explained sisters", () => {
    // Daughter with unknown-status mother and affected sibling sharing mother -> 0.5 upper bound
    const matNodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("brother", "male", true),
    ];
    const matRes = computeRisk(
      matNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "brother"),
        makeEdge("mother", "brother"),
      ],
      "index",
      "XLD",
    );
    expect(matRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(matRes.confidence).toBe("inferred");
    expect(matRes.basis.join(" ").toLowerCase()).toContain("affected sibling sharing this mother");
    expect(matRes.basis.join(" ")).toContain("up to 50% if inherited from the mother");

    // Daughter with unknown-status father and affected sister sharing father -> 1.0 (100% paternal X transmission)
    const patNodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false),
      makeNode("sister", "female", true),
    ];
    const patRes = computeRisk(
      patNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "sister"),
        makeEdge("mother", "sister"),
      ],
      "index",
      "XLD",
    );
    expect(patRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(1);
    expect(patRes.confidence).toBe("inferred");
    expect(patRes.basis.join(" ")).toContain("up to 100% if inherited from the father");

    // Both parents unknown-status + affected sister -> reports higher (paternal) 100% upper bound, even if mother is listed first
    const bothUnknownNodes = [
      makeNode("index", "female", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("sister", "female", true),
    ];
    const bothUnknownEdges = [
      makeEdge("mother", "index"),
      makeEdge("father", "index"),
      makeEdge("mother", "sister"),
      makeEdge("father", "sister"),
    ];
    const bothUnknownSisRes = computeRisk(bothUnknownNodes, bothUnknownEdges, "index", "XLD");
    expect(bothUnknownSisRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(1);
    expect(bothUnknownSisRes.confidence).toBe("inferred");
    expect(bothUnknownSisRes.basis.join(" ")).toContain("up to 100% if inherited from the father");

    // Both parents unknown-status + affected brother -> father cannot pass X to son, so implicates mother (50%)
    const bothUnknownBroNodes = [
      makeNode("index", "female", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("brother", "male", true),
    ];
    const bothUnknownBroEdges = [
      makeEdge("mother", "index"),
      makeEdge("father", "index"),
      makeEdge("mother", "brother"),
      makeEdge("father", "brother"),
    ];
    const bothUnknownBroRes = computeRisk(bothUnknownBroNodes, bothUnknownBroEdges, "index", "XLD");
    expect(bothUnknownBroRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(bothUnknownBroRes.confidence).toBe("inferred");
    expect(bothUnknownBroRes.basis.join(" ")).toContain("up to 50% if inherited from the mother");

    // Daughter with unknown-status mother, unaffected father, and half-sister explained by otherFather -> 0.01
    const explainedHalfSisNodes = [
      makeNode("index", "female", false),
      makeNode("father", "male", false),
      makeNode("otherFather", "male", true),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("halfSister", "female", true),
    ];
    const explainedRes = computeRisk(
      explainedHalfSisNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("otherFather", "halfSister"),
        makeEdge("mother", "halfSister"),
      ],
      "index",
      "XLD",
    );
    expect(explainedRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(explainedRes.confidence).toBe("assumed");
  });

  it("restores 0.5 XLD risk for daughter when an affected parent has type 'unknown'", () => {
    const nodes = [makeNode("index", "female", false), makeNode("parent", "unknown", true)];
    const res = computeRisk(nodes, [makeEdge("parent", "index")], "index", "XLD");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(res.confidence).toBe("strong");
  });

  it("returns 0.5 upper bound for XLD son when an affected parent has unknown sex", () => {
    const nodes = [
      makeNode("index", "male", false),
      makeNode("father", "male", false),
      makeNode("parent", "unknown", true),
    ];
    const res = computeRisk(nodes, [makeEdge("father", "index"), makeEdge("parent", "index")], "index", "XLD");
    expect(res.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(res.confidence).toBe("inferred");
    expect(res.basis.join(" ")).toContain("sex is not recorded");
    expect(res.basis.join(" ")).toContain("a father's X is not passed to sons");
    expect(res.basis.join(" ")).toContain("if this parent is the mother, up to 50%");
  });

  it("honours isStatusUnknown for unknown-sex index in XLD", () => {
    // Unknown-status parent with no affected sibling -> 0.01 with unknown-status wording (not 'No affected parents')
    const baseUnknownNodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
    ];
    const baseRes = computeRisk(
      baseUnknownNodes,
      [makeEdge("father", "index"), makeEdge("mother", "index")],
      "index",
      "XLD",
    );
    expect(baseRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(baseRes.confidence).toBe("assumed");
    expect(baseRes.basis.join(" ")).toMatch(/unknown/i);
    expect(baseRes.basis.join(" ")).not.toMatch(/No affected parents identified/i);

    // Unknown-status mother + affected brother -> 0.5 upper bound
    const matBroNodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false),
      makeNode("mother", "female", false, false, "Mother", { statusUnknown: true }),
      makeNode("brother", "male", true),
    ];
    const matBroRes = computeRisk(
      matBroNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "brother"),
        makeEdge("mother", "brother"),
      ],
      "index",
      "XLD",
    );
    expect(matBroRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(matBroRes.confidence).toBe("inferred");

    // Unknown-status father + affected sister -> 0.5 sex-weighted upper bound (0.5*1.0 + 0.5*0)
    const patSisNodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false),
      makeNode("sister", "female", true),
    ];
    const patSisRes = computeRisk(
      patSisNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "sister"),
        makeEdge("mother", "sister"),
      ],
      "index",
      "XLD",
    );
    expect(patSisRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.5);
    expect(patSisRes.confidence).toBe("inferred");

    // Unknown-status father + affected brother (mother confirmed unaffected) -> father cannot pass X to son -> 0.01
    const patBroNodes = [
      makeNode("index", "unknown", false),
      makeNode("father", "male", false, false, "Father", { statusUnknown: true }),
      makeNode("mother", "female", false),
      makeNode("brother", "male", true),
    ];
    const patBroRes = computeRisk(
      patBroNodes,
      [
        makeEdge("father", "index"),
        makeEdge("mother", "index"),
        makeEdge("father", "brother"),
        makeEdge("mother", "brother"),
      ],
      "index",
      "XLD",
    );
    expect(patBroRes.entries.find((e) => e.label === "Risk individual is affected")?.value).toBe(0.01);
    expect(patBroRes.confidence).toBe("assumed");
  });
});
