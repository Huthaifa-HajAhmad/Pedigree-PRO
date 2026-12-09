import { describe, expect, it } from "vitest";
import { computeRisk, type RiskResult } from "@/lib/risk-calculator";

// Hand-worked figures for autosomal recessive (AR) families where a parent is recorded as unaffected.
// The allele frequency q comes from the population carrier rate Pc = 2q(1 − q). Pc = 9/50 gives q = 1/10 exactly.
// A recorded unaffected carrier has chance 2pq / (1 − q² × penetrance). Two copies, which can be unaffected
// only when penetrance is below 100%, have chance q² × (1 − penetrance) / (1 − q² × penetrance).
type Status = "affected" | "unaffected";
const person = (id: string, type: string, status?: Status) => ({
  id, type, affected: status === "affected", carrier: false,
  ...(status === undefined ? {} : { phenotypeStatus: status }),
});
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: RiskResult, label: string) => r.entries.find((e) => e.label === label)?.value;
const PC = 9 / 50;

describe("AR: recorded unaffected parents with no family history (Pc = 9/50, so q = 1/10)", () => {
  const childOfTwoUnaffectedParents = (penetrance?: number) => computeRisk(
    [person("m", "female", "unaffected"), person("f", "male", "unaffected"), person("i", "male")],
    [edge("m", "i"), edge("f", "i")], "i", "AR", PC, penetrance,
  );

  // Penetrance 50%: carrier given unaffected = (18/100) / (199/200) = 36/199. Two copies given unaffected = 1/199.
  // Chance a parent passes a variant copy = 1/199 + (36/199) / 2 = 19/199.
  // Child (status not recorded): two copies = (19/199)² = 361/39601. Carrier = 2 × 19/199 × 180/199 = 6840/39601.
  it("penetrance 50%: each unaffected parent passes the variant on with 19/199", () => {
    const r = childOfTwoUnaffectedParents(0.5);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(6840 / 39601, 10);
    expect(valueOf(r, "Risk individual has two variant copies")).toBeCloseTo(361 / 39601, 10);
  });

  // Full penetrance: carrier given unaffected = (18/100) / (99/100) = 2/11. Each parent passes it on with 1/11.
  // Child: two copies = 1/121. Carrier = 2 × 1/11 × 10/11 = 20/121.
  it("full penetrance: the standard 2pq / (1 − q²) gives 2/11, so each parent passes on 1/11", () => {
    const r = childOfTwoUnaffectedParents();
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(20 / 121, 10);
    expect(valueOf(r, "Risk individual is affected")).toBeCloseTo(1 / 121, 10);
  });

  // No stored parent status: each untested parent passes a variant copy with chance q = 1/10 (Hardy-Weinberg).
  // Child two copies = q² = 1/100. Was 81/10000 (Pc/2 = 9/100 per parent) before the untested-parent change.
  it("no stored parent status: each untested parent passes a copy with chance q, so two copies = q² = 1/100", () => {
    const r = computeRisk(
      [person("m", "female"), person("f", "male"), person("i", "male")],
      [edge("m", "i"), edge("f", "i")], "i", "AR", PC, 0.5,
    );
    expect(valueOf(r, "Risk individual has two variant copies")).toBeCloseTo(1 / 100, 10);
  });
});

describe("AR: recorded unaffected parent of an affected child (no new variant assumed)", () => {
  // The focal person has no parents, so their priors are two copies a = q² = 1/100 and one copy c = Pc = 9/50.
  // An affected child needs one copy from this person: weight 1 for two copies, 1/2 for one copy.
  // Penetrance 50%, one affected child. Weights: two copies a × (1 − 1/2) = 1/200 = 100/20000; one copy c × 1/2 = 9/100 = 1800/20000.
  // Total = 1900/20000. Carrier = 1800/1900 = 18/19. Two copies = 100/1900 = 1/19. (Were 200/209 and 9/209 with a = 81/10000.)
  const withAffectedChildren = (penetrance: number | undefined, childCount: number) => {
    const children = Array.from({ length: childCount }, (_, k) => person(`c${k}`, "male", "affected"));
    return computeRisk(
      [person("i", "female", "unaffected"), ...children],
      children.map((c) => edge("i", c.id)), "i", "AR", PC, penetrance,
    );
  };

  it("one affected child, penetrance 50%: carrier 18/19 and two copies 1/19", () => {
    const r = withAffectedChildren(0.5, 1);
    expect(valueOf(r, "Risk individual is a carrier (given unaffected and an affected child)")).toBeCloseTo(18 / 19, 10);
    expect(valueOf(r, "Risk individual has two variant copies, given unaffected and an affected child (penetrance 50%)")).toBeCloseTo(1 / 19, 10);
  });

  // Two affected children: one-copy weight is c × (1/2)² = 9/200 = 900/20000, two copies 100/20000 → carrier = 900/1000 = 9/10.
  it("two affected children, penetrance 50%: carrier 9/10 (was 100/109)", () => {
    const r = withAffectedChildren(0.5, 2);
    expect(valueOf(r, "Risk individual is a carrier (given unaffected and an affected child)")).toBeCloseTo(9 / 10, 10);
  });

  // Full penetrance: two copies cannot be unaffected, so the carrier is certain: 1.
  it("full penetrance with one affected child: the person is a carrier with certainty", () => {
    const r = withAffectedChildren(undefined, 1);
    expect(valueOf(r, "Risk individual is a carrier (given unaffected and an affected child)")).toBe(1);
  });

  // No child evidence in the same family: the figure is unchanged from before (carrier Pc = 9/50, given unaffected).
  it("no affected child: keeps the carrier figure the calculator already gave", () => {
    const r = computeRisk([person("i", "female", "unaffected")], [], "i", "AR", PC, 0.5);
    expect(valueOf(r, "Risk individual is a carrier (given unaffected)")).toBeCloseTo((9 / 50) / (1 - (1 / 100) * 0.5), 10);
  });
});
