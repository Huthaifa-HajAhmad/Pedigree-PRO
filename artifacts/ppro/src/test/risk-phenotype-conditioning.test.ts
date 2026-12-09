import { describe, expect, it } from "vitest";
import { computeRisk, type RiskResult } from "@/lib/risk-calculator";

// Hand-worked figures. Each test states its arithmetic. Nodes carry `phenotypeStatus` when the status is recorded.
type Status = "affected" | "unaffected" | "unknown";
const node = (id: string, type: string, status?: Status, carrier = false) => {
  const affected = status === "affected";
  return { id, type, affected, carrier, ...(status === undefined ? {} : { phenotypeStatus: status }) };
};
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: RiskResult, label: string) => r.entries.find((e) => e.label === label)?.value;
const valueStarting = (r: RiskResult, prefix: string) => r.entries.find((e) => e.label.startsWith(prefix))?.value;

// Carrier mother, untested father (Pc = 2%), index child. The untested father passes a copy with chance
// q = (1 − √(1 − 2Pc)) / 2 ≈ 0.0101. Affected genotype prior A = 1/2 × q; carrier prior 1/2.
const Q = (1 - Math.sqrt(1 - 2 * 0.02)) / 2;
const A = 0.5 * Q;
const carrierMotherIndex = (status: Status | undefined) => [
  node("m", "female", undefined, true),
  node("f", "male"),
  node("i", "male", status),
];
const carrierMotherLinks = [edge("m", "i"), edge("f", "i")];

describe("recessive index with a carrier mother and an untested father (Pc = 2%)", () => {
  // Full penetrance (no value given). Recorded unaffected: the affected genotype is excluded and the carrier
  // share is rescaled by 1 / (1 − A). Carrier given unaffected = 0.5 / (1 − A). Was 0.5 / 0.995 with A = 0.005.
  // Their children: (0 + carrier / 2) × q.
  it("recorded unaffected: child figure (carrier/2) × q and own carrier figure 0.5 / (1 − A)", () => {
    const r = computeRisk(carrierMotherIndex("unaffected"), carrierMotherLinks, "i", "AR", 0.02);
    expect(valueOf(r, "Risk each child is affected (partner pop. rate)")).toBeCloseTo((0.5 / (1 - A) / 2) * Q, 10);
    expect(valueOf(r, "Risk individual is a carrier (given unaffected)")).toBeCloseTo(0.5 / (1 - A), 10);
    expect(valueOf(r, "Risk individual has two variant copies, given unaffected (assumes full penetrance)")).toBe(0);
  });

  // Status not examined: plain figures. Affected genotype A and carrier 0.5 are both unconditioned.
  // Children: (A + 0.5 / 2) × q (was (0.005 + 0.25) × 0.01 = 0.00255).
  it("status unknown: child figure (A + 1/4) × q, with the plain own figures", () => {
    const r = computeRisk(carrierMotherIndex("unknown"), carrierMotherLinks, "i", "AR", 0.02);
    expect(valueOf(r, "Risk each child is affected (partner pop. rate)")).toBeCloseTo((A + 0.25) * Q, 10);
    expect(valueOf(r, "Risk individual is a carrier")).toBe(0.5);
  });

  // A derived unaffected status (nothing recorded) keeps the old plain figures, so existing pedigrees do not change.
  it("derived unaffected (not recorded): child figure stays the plain (A + 1/4) × q", () => {
    const r = computeRisk(carrierMotherIndex(undefined), carrierMotherLinks, "i", "AR", 0.02);
    expect(valueOf(r, "Risk each child is affected (partner pop. rate)")).toBeCloseTo((A + 0.25) * Q, 10);
  });

  // Penetrance 50%, recorded unaffected. Affected genotype: A × 0.5 / (1 − A × 0.5). Carrier: 0.5 / (1 − A × 0.5).
  // Children (transmission): (affected + carrier / 2) × q. Was 0.00253133 with A = 0.005 and Pc/2 in place of q.
  it("recorded unaffected at penetrance 50%: the Bayes share is used for the child genotype figure", () => {
    const r = computeRisk(carrierMotherIndex("unaffected"), carrierMotherLinks, "i", "AR", 0.02, 0.5);
    const denominator = 1 - A * 0.5;
    const transmit = (A * 0.5) / denominator + (0.5 / denominator) / 2;
    expect(valueStarting(r, "Risk each child has two variant copies (partner pop. rate")).toBeCloseTo(transmit * Q, 10);
  });
});

describe("X-linked recessive son of an affected mother, recorded unaffected (penetrance 80%)", () => {
  // Heterozygous mother: son's affected genotype prior 1/2. Given unaffected: 0.5 × 0.2 / (1 − 0.5 × 0.8) = 0.1 / 0.6 = 1/6.
  // Homozygous mother: prior 1. Given unaffected: 1 × 0.2 / (1 − 0.8) = 1.
  const sonOfAffectedMother = (status: Status | undefined) => computeRisk(
    [node("m", "female", "affected"), node("i", "male", status)],
    [edge("m", "i")], "i", "XLR", undefined, 0.8,
  );

  it("gives 1/6 for the heterozygote scenario and 100% for the homozygote scenario", () => {
    const r = sonOfAffectedMother("unaffected");
    expect(valueStarting(r, "Risk each son is affected if mother is a manifesting heterozygote, given unaffected")).toBeCloseTo(1 / 6, 10);
    expect(valueStarting(r, "Risk each son is affected if mother is homozygous, given unaffected")).toBe(1);
  });

  it("with the status unknown, keeps the plain 80% and 40% figures", () => {
    const r = sonOfAffectedMother("unknown");
    expect(valueOf(r, "Risk each son is affected if mother is homozygous (penetrance 80%)")).toBeCloseTo(0.8, 10);
    expect(valueOf(r, "Risk each son is affected if mother is a manifesting heterozygote (penetrance 80%)")).toBeCloseTo(0.4, 10);
  });
});

describe("a recorded unaffected status that cannot be true", () => {
  it("gives no figure when a recessive person must be affected (both parents affected, full penetrance)", () => {
    const r = computeRisk(
      [node("m", "female", "affected"), node("f", "male", "affected"), node("i", "male", "unaffected")],
      [edge("m", "i"), edge("f", "i")], "i", "AR", 0.02,
    );
    expect(r.entries).toEqual([]);
    expect(r.basis.join(" ")).toMatch(/recorded as unaffected, but the model says they must be affected/);
  });
});

describe("dominant person recorded unaffected at full penetrance", () => {
  // Affected father, unaffected mother with no parents: parents give inheritance 0.5. Given unaffected at p = 1: 0.5 × 0 / 0.5 = 0.
  it("gives a conditioned carrier figure of 0 with the full-penetrance label", () => {
    const r = computeRisk(
      [node("f", "male", "affected"), node("m", "female"), node("i", "male", "unaffected")],
      [edge("f", "i"), edge("m", "i")], "i", "AD",
    );
    expect(valueOf(r, "Risk individual carries the variant, given unaffected (assumes full penetrance)")).toBe(0);
    expect(valueOf(r, "Prior risk before considering their unaffected status")).toBe(0.5);
  });
});

describe("who each figure is about", () => {
  it("marks the person's own status and figures as self and relatives' figures as child", () => {
    const r = computeRisk([node("i", "male", "affected")], [], "i", "AD", undefined, 0.8);
    expect(r.entries.find((e) => e.label === "Individual is affected")?.subject).toBe("self");
    expect(r.entries.filter((e) => e.label.startsWith("Risk each child")).every((e) => e.subject === "child")).toBe(true);
  });
});
