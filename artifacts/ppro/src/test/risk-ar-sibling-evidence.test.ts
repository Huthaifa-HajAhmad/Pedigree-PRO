import { describe, expect, it } from "vitest";
import { computeRisk, type RiskResult } from "@/lib/risk-calculator";

// Autosomal recessive (AR) figures for an unexamined person whose affected sibling shares the parents.
// Pc = 9/50 gives allele frequency q = 1/10 exactly, because Pc = 2q(1 − q).
// A recorded unaffected parent with one affected child is conditioned on both facts (see risk-recessive-carrier.ts).
type Status = "affected" | "unaffected";
const person = (id: string, type: string, status?: Status) => ({
  id, type, affected: status === "affected", carrier: false,
  ...(status === undefined ? {} : { phenotypeStatus: status }),
});
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: RiskResult, label: string) => r.entries.find((e) => e.label === label)?.value;
const PC = 9 / 50;

// Two recorded unaffected parents, one affected child (sibling of the focal person). The focal person's status is optional:
// leaving it out means the person is not examined.
const sharedParentsWithAffectedSibling = (penetrance?: number, focalStatus?: Status) => computeRisk(
  [person("m", "female", "unaffected"), person("f", "male", "unaffected"), person("c", "female", "affected"), person("i", "male", focalStatus)],
  [edge("m", "i"), edge("f", "i"), edge("m", "c"), edge("f", "c")], "i", "AR", PC, penetrance,
);

describe("AR: affected sibling with recorded unaffected parents", () => {
  // Penetrance 50%. Each parent has prior two copies 1/100 and one copy 18/100.
  // Weights with the affected child: two copies 1/100 × (1 − 1/2) = 5/1000; one copy 18/100 × 1/2 = 90/1000. Total 95/1000.
  // So each parent has one copy with chance 90/95 = 18/19 and two copies with chance 5/95 = 1/19.
  // Each parent passes a copy on with chance 1/19 + (18/19) × 1/2 = 10/19. The parents are unrelated, so they act independently.
  // Unexamined sibling: two copies = (10/19)² = 100/361 ≈ 27.7%. Carrier = 2 × (10/19) × (9/19) = 180/361.
  // Keeping the parents as obligate carriers instead gives (1/2)² = 25%, which ignores the chance a parent has two copies.
  it("penetrance 50%: each parent passes a copy with 10/19, so the sibling has two copies with (10/19)²", () => {
    const r = sharedParentsWithAffectedSibling(0.5);
    expect(valueOf(r, "Risk individual has two variant copies")).toBeCloseTo(100 / 361, 10);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(180 / 361, 10);
  });

  it("penetrance 50%: the parents are not described as obligate carriers", () => {
    const r = sharedParentsWithAffectedSibling(0.5);
    expect(r.basis.join(" ")).not.toContain("inferred as obligate carriers");
  });

  // Full penetrance: a recorded unaffected parent cannot have two copies, so each parent is an obligate carrier.
  // Each passes a copy with chance 1/2, so the parents' step is 25%. This must stay exactly as it was.
  it("full penetrance: both parents are obligate carriers, so the parents' step stays 25%", () => {
    const r = sharedParentsWithAffectedSibling();
    expect(r.mathSteps).toContain("P(individual affected) = P(parent 1 carrier) * P(parent 2 carrier) * 0.25 = 1 * 1 * 0.25 = 25%");
    expect(r.basis.join(" ")).toContain("Parent 1 has affected child — inferred as obligate carrier.");
  });
});

// Full penetrance: both parents are obligate carriers (see above). Each passes a copy with chance 1/2, so the
// individual's own chances are unchanged by any status they have: an unexamined person keeps 25% and 50%.
describe("AR: full penetrance, obligate-carrier parents, focal sibling status", () => {
  const findValue = (r: RiskResult, prefix: string) => r.entries.find((e) => e.label.startsWith(prefix))?.value;

  it("full penetrance: unexamined sibling keeps 25% affected and 50% carrier", () => {
    const r = sharedParentsWithAffectedSibling();
    expect(findValue(r, "Risk individual is affected")).toBeCloseTo(0.25, 10);
    expect(findValue(r, "Risk individual is a carrier")).toBeCloseTo(0.5, 10);
  });

  // Recorded unaffected: the affected genotype is excluded (0), and the carrier chance is 0.5 / (1 − 0.25) = 2/3.
  it("full penetrance: a sibling recorded unaffected gets 0% and 2/3", () => {
    const r = sharedParentsWithAffectedSibling(undefined, "unaffected");
    expect(findValue(r, "Risk individual has two variant copies")).toBe(0);
    expect(findValue(r, "Risk individual is a carrier")).toBeCloseTo(2 / 3, 10);
  });
});

// A half-sibling shares only the mother. Father has no family evidence, so he passes a copy with chance q = 1/10.
// Mother, recorded unaffected with one affected child at penetrance 50%, passes a copy with chance 10/19 (as above).
// Sibling two copies = 10/19 × 1/10 = 1/19.
describe("AR: affected half-sibling sharing only a recorded unaffected mother", () => {
  it("penetrance 50%: the mother's conditioned chance is used, so the sibling has two copies with chance 1/19", () => {
    const r = computeRisk(
      [person("m", "female", "unaffected"), person("f", "male"), person("h", "female", "affected"), person("o", "male"), person("i", "male")],
      [edge("m", "i"), edge("f", "i"), edge("m", "h"), edge("o", "h")], "i", "AR", PC, 0.5,
    );
    expect(valueOf(r, "Risk individual has two variant copies")).toBeCloseTo(1 / 19, 10);
    expect(r.basis.join(" ")).not.toContain("half-sibling");
  });
});

// Two unexamined parents (status not recorded) with one affected child and a population carrier rate:
// Each parent has P(aa) = q and P(Aa) = 1 − q, so each transmits a variant copy with (1 + q) / 2.
// At Pc = 9/50 (q = 1/10): t = 11/20, sibling two copies = (11/20)² = 121/400 = 30.25%, carrier = 198/400 = 49.5%.
describe("AR: affected sibling with unexamined parents and a population carrier rate", () => {
  const unexaminedParentsSibling = (popCarrier: number, penetrance?: number) => computeRisk(
    [person("m", "female"), person("f", "male"), person("c", "female", "affected"), person("i", "male")],
    [edge("m", "i"), edge("f", "i"), edge("m", "c"), edge("f", "c")], "i", "AR", popCarrier, penetrance,
  );

  it("full penetrance (Pc = 9/50, q = 1/10): sibling two copies is (11/20)² = 30.25% and carrier is 198/400", () => {
    const r = unexaminedParentsSibling(PC);
    expect(valueOf(r, "Risk individual is affected")).toBeCloseTo(121 / 400, 10);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(198 / 400, 10);
    expect(r.basis.join(" ")).not.toContain("inferred as obligate");
  });

  it("penetrance 50% (Pc = 9/50, q = 1/10): sibling two copies stays (11/20)² because parents are unexamined", () => {
    const r = unexaminedParentsSibling(PC, 0.5);
    expect(valueOf(r, "Risk individual has two variant copies")).toBeCloseTo(121 / 400, 10);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(198 / 400, 10);
  });

  it("full penetrance (Pc = 2%): sibling risk rises from 25% to ((1 + q) / 2)² ≈ 25.51%", () => {
    const q = (1 - Math.sqrt(1 - 2 * 0.02)) / 2;
    const t = (1 + q) / 2;
    const r = unexaminedParentsSibling(0.02);
    expect(valueOf(r, "Risk individual is affected")).toBeCloseTo(t * t, 10);
  });

  it("focal unexamined parent with an affected child agrees with the parent rule (q = 1/10)", () => {
    const r = computeRisk(
      [person("i", "female"), person("c", "male", "affected")],
      [edge("i", "c")], "i", "AR", PC,
    );
    expect(valueOf(r, "Risk individual is a carrier (given an affected child)")).toBeCloseTo(9 / 10, 10);
    expect(valueOf(r, "Risk individual is affected (given an affected child)")).toBeCloseTo(1 / 10, 10);
  });
});
