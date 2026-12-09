import { describe, expect, it } from "vitest";
import { computeRisk, type RiskResult } from "@/lib/risk-calculator";

// Autosomal dominant (AD): an unaffected parent whose child is affected.
// Both figures assume the child's variant was inherited, not new (no de novo variant).
// Shared setup: the focal parent has an affected parent, so their inherited chance is 1/2. Penetrance 80%.
// Carrier given unaffected: y = (1/2)(1/5) / (1 − (1/2)(4/5)) = 1/6, so the prior odds are 1/5.
// Each affected child whose other parent is affected multiplies the odds by 3/2 (the child is 3/4 likely to carry the variant
// if this parent does, and 1/2 likely if not).
const person = (id: string, type: string, status?: "affected" | "unaffected") => ({
  id, type, affected: status === "affected", carrier: false,
  ...(status === undefined ? {} : { phenotypeStatus: status }),
});
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: RiskResult, label: string) => r.entries.find((e) => e.label === label)?.value;
const P80 = 0.8;
const CARRIER_LABEL = "Risk individual carries the variant, given unaffected and an affected child (penetrance 80%)";

// Focal parent "f" (unaffected) with affected grandfather "gf". Child "c" is affected. Other parent "o" has the given status.
function familyWithOtherParent(otherStatus: "affected" | "unaffected" | undefined, penetrance?: number, extraChildren = 0): RiskResult {
  const children = [person("c", "male", "affected")];
  for (let k = 0; k < extraChildren; k++) children.push(person(`c${k + 2}`, "male", "affected"));
  const nodes = [
    person("gf", "male", "affected"), person("gm", "female"), person("f", "male", "unaffected"),
    person("o", "female", otherStatus), ...children,
  ];
  const edges = [
    edge("gf", "f"), edge("gm", "f"), edge("f", "o", "couple"),
    ...children.flatMap((c) => [edge("f", c.id), edge("o", c.id)]),
  ];
  return computeRisk(nodes, edges, "f", "AD", undefined, penetrance);
}

describe("AD: unaffected parent whose child is affected, other parent affected (recorded)", () => {
  // Odds 1/5 × 3/2 = 3/10, so the posterior is 3/13 (= 3y / (2 + y) with y = 1/6).
  it("penetrance 80%: carrier chance rises from 1/6 to 3/13", () => {
    const r = familyWithOtherParent("affected", P80);
    expect(valueOf(r, CARRIER_LABEL)).toBeCloseTo(3 / 13, 10);
  });

  // Hand check by joint weights: carrier 1/2 × 1/5 × (3/4) × 0.8 = 0.06, non-carrier 1/2 × 1 × (1/2) × 0.8 = 0.2.
  // 0.06 / 0.26 = 3/13.
  it("states the no-de-novo assumption on the figure", () => {
    const r = familyWithOtherParent("affected", P80);
    expect(r.basis.join(" ")).toMatch(/no de novo variant/i);
  });

  // Two affected children: odds 1/5 × (3/2)² = 9/20, so the posterior is 9/29.
  it("two affected children whose other parent is affected: odds multiply by (3/2)² and give 9/29", () => {
    const r = familyWithOtherParent("affected", P80, 1);
    expect(valueOf(r, CARRIER_LABEL)).toBeCloseTo(9 / 29, 10);
  });

  // Full penetrance: an unaffected parent cannot carry the variant, so the figure stays 0 (no conflict).
  it("full penetrance: stays 0, because an unaffected parent cannot carry the variant", () => {
    const r = familyWithOtherParent("affected", undefined);
    expect(valueOf(r, "Risk individual carries the variant, given unaffected and an affected child (assumes full penetrance)")).toBe(0);
  });
});

describe("AD: unaffected parent whose child is affected, other parent not affected (not modelled)", () => {
  // The other parent is not known to be affected, so the variant could come from them or arise new. That needs a de novo rate.
  // The figure keeps the prior-given-unaffected value 1/6, and the basis says the child is not used.
  it("keeps 1/6 and says the affected child is not used", () => {
    const r = familyWithOtherParent(undefined, P80);
    expect(valueOf(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBeCloseTo(1 / 6, 10);
    expect(r.basis.join(" ")).toMatch(/affected child whose other parent is not recorded as affected is not used/i);
  });
});

describe("AD: affected child's own figure only mentions unupdated parents", () => {
  // The unaffected parent's own figure now uses the child when the other parent is affected, so the child's note should not
  // say the parents are not updated.
  it("does not give the 'not updated' note when the other parent is affected", () => {
    const ns = [person("i", "male", "affected"), person("f", "male", "unaffected"), person("m", "female", "affected")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, P80);
    expect(r.basis.join(" ")).not.toMatch(/not updated by that child/i);
  });
});
