import { describe, expect, it } from "vitest";
import { computeRisk, type RiskResult } from "@/lib/risk-calculator";
import { memberFigure } from "@/features/pedigree-editor/panels/MemberRiskList";

// Hand-worked figures for people recorded as unaffected whose figures were not yet conditioned on that record.
// A person with no stored status must keep the figures they had before (checked in each group below).
type Status = "affected" | "unaffected" | "unknown";
const node = (id: string, type: string, status?: Status, carrier = false) => {
  const affected = status === "affected";
  return { id, type, affected, carrier, ...(status === undefined ? {} : { phenotypeStatus: status }) };
};
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: RiskResult, label: string) => r.entries.find((e) => e.label === label)?.value;

describe("X-linked recessive child of unknown sex, mother a known carrier, father unaffected (Pc not used)", () => {
  // Son gets the mother's variant with 1/2: affected genotype a = 1/2 × 1/2 = 1/4. Daughter gets it with 1/2: carrier c = 1/4.
  // Recorded unaffected at penetrance 50%: unaffected chance = 1 − 1/4 × 1/2 = 7/8.
  // Affected given unaffected = (1/4 × 1/2) / (7/8) = 1/7. Carrier given unaffected = (1/4) / (7/8) = 2/7.
  const motherCarrierChild = (status: Status | undefined, penetrance?: number) => computeRisk(
    [node("m", "female", undefined, true), node("f", "male"), node("i", "unknown", status)],
    [edge("m", "i"), edge("f", "i")], "i", "XLR", undefined, penetrance,
  );

  it("recorded unaffected at penetrance 50%: affected 1/7 and carrier 2/7", () => {
    const r = motherCarrierChild("unaffected", 0.5);
    expect(valueOf(r, "Risk child is affected, given unaffected (penetrance 50%)")).toBeCloseTo(1 / 7, 10);
    expect(valueOf(r, "Risk child is a carrier, given unaffected (penetrance 50%)")).toBeCloseTo(2 / 7, 10);
  });

  // Full penetrance: unaffected chance = 1 − 1/4 = 3/4. Affected given unaffected = 0. Carrier = (1/4) / (3/4) = 1/3.
  it("recorded unaffected at full penetrance: affected 0 and carrier 1/3", () => {
    const r = motherCarrierChild("unaffected");
    expect(valueOf(r, "Risk child is affected, given unaffected (assumes full penetrance)")).toBe(0);
    expect(valueOf(r, "Risk child is a carrier, given unaffected (assumes full penetrance)")).toBeCloseTo(1 / 3, 10);
  });

  // Status not recorded: the plain figures stay. The transmission 1/2 and the disease 1/4 × 1/2 = 1/8 are unchanged.
  it("with no stored status, keeps the plain transmission figure and disease figure", () => {
    const r = motherCarrierChild(undefined, 0.5);
    expect(valueOf(r, "Risk child inherits the maternal variant")).toBe(0.5);
    expect(valueOf(r, "Risk child is affected (penetrance 50%)")).toBeCloseTo(0.125, 10);
  });
});

describe("X-linked recessive child of unknown sex, father affected, mother's carrier chance from her carrier mother (1/2)", () => {
  // Mother carrier chance 1/2, so she passes the variant with t = 1/4. Affected genotype a = t = 1/4 (sons and daughters).
  // Carrier genotype c = 1/2 × (1 − t) = 3/8 (daughters only). Recorded unaffected at penetrance 50%:
  // unaffected chance = 1 − 1/8 = 7/8. Affected given unaffected = (1/4 × 1/2) / (7/8) = 1/7. Carrier = (3/8) / (7/8) = 3/7.
  const fatherAffectedChild = (status: Status | undefined, penetrance?: number) => computeRisk(
    [
      node("g", "female", undefined, true),
      node("m", "female"),
      node("f", "male", "affected"),
      node("i", "unknown", status),
    ],
    [edge("g", "m"), edge("m", "i"), edge("f", "i")], "i", "XLR", undefined, penetrance,
  );

  it("recorded unaffected at penetrance 50%: affected 1/7 and carrier 3/7", () => {
    const r = fatherAffectedChild("unaffected", 0.5);
    expect(valueOf(r, "Risk child is affected, given unaffected (penetrance 50%)")).toBeCloseTo(1 / 7, 10);
    expect(valueOf(r, "Risk child is a carrier, given unaffected (penetrance 50%)")).toBeCloseTo(3 / 7, 10);
  });

  // Full penetrance: affected given unaffected = 0, carrier = (3/8) / (1 − 1/4) = 1/2.
  it("recorded unaffected at full penetrance: affected 0 and carrier 1/2", () => {
    const r = fatherAffectedChild("unaffected");
    expect(valueOf(r, "Risk child is affected, given unaffected (assumes full penetrance)")).toBe(0);
    expect(valueOf(r, "Risk child is a carrier, given unaffected (assumes full penetrance)")).toBeCloseTo(1 / 2, 10);
  });

  it("with no stored status, keeps the paternal-variant transmission figure of 1/2", () => {
    const r = fatherAffectedChild(undefined, 0.5);
    expect(valueOf(r, "Risk child inherits the paternal variant (assuming 50% female)")).toBe(0.5);
  });
});

describe("X-linked dominant child of unknown sex, affected father and affected mother (penetrance 50%)", () => {
  // Affected genotype chance a = 3/4. Recorded unaffected: unaffected chance = 1 − 3/4 × 1/2 = 5/8.
  // Carries the variant given unaffected = (3/4 × 1/2) / (5/8) = 3/5. The prior before the record is 3/4.
  const bothAffectedParents = (status: Status | undefined, penetrance?: number) => computeRisk(
    [node("f", "male", "affected"), node("m", "female", "affected"), node("i", "unknown", status)],
    [edge("f", "i"), edge("m", "i")], "i", "XLD", undefined, penetrance,
  );

  it("recorded unaffected at penetrance 50%: carries the variant 3/5, with the prior 3/4 beside it", () => {
    const r = bothAffectedParents("unaffected", 0.5);
    expect(valueOf(r, "Risk individual carries the variant, given unaffected (penetrance 50%)")).toBeCloseTo(3 / 5, 10);
    expect(valueOf(r, "Prior risk before considering their unaffected status")).toBeCloseTo(3 / 4, 10);
  });

  // Full penetrance: the variant-carrying share given unaffected is 0.
  it("recorded unaffected at full penetrance: carries the variant with chance 0", () => {
    const r = bothAffectedParents("unaffected");
    expect(valueOf(r, "Risk individual carries the variant, given unaffected (assumes full penetrance)")).toBe(0);
  });

  it("with the status unknown, keeps the plain 3/4 disease figure", () => {
    const r = bothAffectedParents("unknown");
    expect(valueOf(r, "Risk individual is affected (assumes heterozygous mother, full penetrance)")).toBeCloseTo(0.75, 10);
  });

  // No stored status, penetrance set: the figures stay as they were (transmission 3/4 and disease 3/4 × 1/2 = 3/8).
  it("with no stored status and penetrance set, keeps the plain transmission and disease figures", () => {
    const r = bothAffectedParents(undefined, 0.5);
    expect(valueOf(r, "Risk individual inherits the variant")).toBeCloseTo(0.75, 10);
    expect(valueOf(r, "Risk individual is affected (penetrance 50%)")).toBeCloseTo(0.375, 10);
  });
});

describe("autosomal recessive parent recorded unaffected (unaffected sibling of an affected person, population carrier rate 2%)", () => {
  // Parent p0 is unaffected with an affected sibling. Their prior is one copy 1/2 and two copies 1/4.
  // At penetrance 50%, given unaffected: one copy = 1/2 ÷ 7/8 = 4/7, two copies = 1/4 × 1/2 ÷ 7/8 = 1/7.
  // The parent passes a variant copy with 1/7 + (4/7) / 2 = 3/7 (two copies always pass one on).
  // The child (status not recorded, other parent untested at 2%, which passes a copy with chance q ≈ 0.0101):
  // carrier = 3/7 + q − 2 × 3/7 × q = 3/7 + q/7 ≈ 0.4300 (was 0.43 with 1/100 in place of q).
  const Q = (1 - Math.sqrt(1 - 2 * 0.02)) / 2;
  const childOfUnaffectedParent = (parentStatus: Status | undefined, penetrance?: number) => computeRisk(
    [
      node("g1", "female"),
      node("g2", "male"),
      node("s", "male", "affected"),
      node("p0", "female", parentStatus),
      node("p1", "male"),
      node("i", "male"),
    ],
    [
      edge("g1", "p0"), edge("g2", "p0"), edge("g1", "s"), edge("g2", "s"),
      edge("p0", "i"), edge("p1", "i"),
    ],
    "i", "AR", 0.02, penetrance,
  );

  it("recorded unaffected parent at penetrance 50%: the child's carrier chance is 3/7 + q/7", () => {
    const r = childOfUnaffectedParent("unaffected", 0.5);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(3 / 7 + Q / 7, 10);
  });

  // At full penetrance the parent's plain 2/3 applies, passing a copy with chance 1/3. The child's carrier chance is
  // 1/3 + q/3 = (1/3)(1 + q) (was (1/3)(1 + 1/100) = 101/300).
  it("recorded unaffected parent at full penetrance keeps the 2/3 figure", () => {
    const r = childOfUnaffectedParent("unaffected");
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo((1 / 3) * (1 + Q), 10);
  });

  it("parent with no stored status keeps the 2/3 figure even at penetrance 50%", () => {
    const r = childOfUnaffectedParent(undefined, 0.5);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo((1 / 3) * (1 + Q), 10);
  });
});

describe("member row for a recorded unaffected son of an affected mother (X-linked recessive, penetrance 80%)", () => {
  // Heterozygous mother: given unaffected 0.5 × 0.2 / (1 − 0.5 × 0.8) = 1/6. Homozygous mother: 1 × 0.2 / (1 − 0.8) = 1.
  // Both scenarios are alternatives, so the row shows the range 16.7–100%, not only the first scenario.
  it("shows the range of the two mother scenarios", () => {
    const r = computeRisk(
      [node("m", "female", "affected"), node("i", "male", "unaffected")],
      [edge("m", "i")], "i", "XLR", undefined, 0.8,
    );
    expect(memberFigure(r)?.percent).toBe("16.7–100%");
    expect(memberFigure(r)?.value).toBe(1);
  });
});
