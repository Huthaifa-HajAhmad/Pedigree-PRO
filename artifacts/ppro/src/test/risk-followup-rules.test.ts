import { describe, expect, it } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";

// Hand-worked figures for the clinical follow-up rules. Each test states its arithmetic.
const node = (id: string, type: string, affected = false, carrier = false) => ({ id, type, affected, carrier });
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueOf = (r: ReturnType<typeof computeRisk>, label: string) => r.entries.find(e => e.label === label)?.value;
const valueMatching = (r: ReturnType<typeof computeRisk>, pattern: RegExp) => r.entries.find(e => pattern.test(e.label))?.value;

describe("related partner of an affected person (AR)", () => {
  // i and p are first cousins: φ = 1/16 (grandparents gA and gB are shared by their parents s1 and s2).
  // The partner passes a variant copy with chance T = φ + (1 − 2φ) × q, where q = 1/10 for a 2% carrier rate
  // (q = (1 − √(1 − 2 × 0.02)) / 2 ≈ 0.0101). Was 0.07125 with Pc/2 = 0.01 in place of q.
  // Child affected = 1 (from affected i) × T. Child carrier = 1 − T.
  const Q = (1 - Math.sqrt(1 - 2 * 0.02)) / 2;
  const FIRST_COUSIN_T = 1 / 16 + (7 / 8) * Q;
  const firstCousinPedigree = (affected: boolean) => [
    node("gA", "male"), node("gB", "female"),
    node("s1", "female"), node("s2", "male"),
    node("U", "male"), node("V", "female"),
    node("i", "male", affected), node("p", "female"),
  ];
  const firstCousinLinks = [
    edge("gA", "s1"), edge("gB", "s1"), edge("gA", "s2"), edge("gB", "s2"),
    edge("s1", "i"), edge("U", "i"), edge("s2", "p"), edge("V", "p"),
    edge("i", "p", "couple"),
  ];

  it("gives child affected = T for an affected person with a first-cousin partner", () => {
    const r = computeRisk(firstCousinPedigree(true), firstCousinLinks, "i", "AR", 0.02);
    expect(valueMatching(r, /child.*affected/i)).toBeCloseTo(FIRST_COUSIN_T, 10);
    expect(valueMatching(r, /child.*carrier/i)).toBeCloseTo(1 - FIRST_COUSIN_T, 10);
    expect(r.basis.join(" ")).toMatch(/kinship φ = 6\.25%/);
  });

  it("applies the same kinship-adjusted partner chance to the disease figure (p = 0.8)", () => {
    // 0.8 × T.
    const r = computeRisk(firstCousinPedigree(true), firstCousinLinks, "i", "AR", 0.02, 0.8);
    expect(valueOf(r, "Risk each child is affected (penetrance 80%)")).toBeCloseTo(0.8 * FIRST_COUSIN_T, 10);
  });

  it("uses q for an unrelated partner, where it was Pc / 2 = 0.01", () => {
    // No kinship: the partner passes a copy with chance q, so child affected = q ≈ 0.0101.
    const ns = [node("i", "female", true), node("p", "male")];
    const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AR", 0.02);
    expect(valueMatching(r, /child.*affected/i)).toBeCloseTo(Q, 10);
  });
});

describe("son of an affected X-linked recessive mother", () => {
  // An affected XLR woman is either homozygous (XaXa) or a manifesting heterozygote (XAXa, affected through
  // skewed X inactivation). A son gets her Xa with probability 1 if homozygous and 1/2 if heterozygous.
  it("gives 100% if she is homozygous and 50% if she is a manifesting heterozygote", () => {
    const r = computeRisk([node("i", "male"), node("m", "female", true)], [edge("m", "i")], "i", "XLR");
    expect(valueOf(r, "Risk each son is affected if mother is homozygous")).toBe(1);
    expect(valueOf(r, "Risk each son is affected if mother is a manifesting heterozygote")).toBe(0.5);
    expect(r.confidence).toBe("inferred");
    expect(r.basis.join(" ")).toMatch(/manifesting heterozygote/i);
  });

  it("applies penetrance to both scenarios (p = 0.8): 0.8 and 0.4", () => {
    const r = computeRisk([node("i", "male"), node("m", "female", true)], [edge("m", "i")], "i", "XLR", undefined, 0.8);
    expect(valueOf(r, "Risk each son is affected if mother is homozygous (penetrance 80%)")).toBeCloseTo(0.8, 10);
    expect(valueOf(r, "Risk each son is affected if mother is a manifesting heterozygote (penetrance 80%)")).toBeCloseTo(0.4, 10);
  });
});

describe("daughter of an affected X-linked recessive mother", () => {
  // A daughter gets one X from each parent. Her figures depend on the mother's scenario and the father's status.
  // Father affected (Xa Y): homozygous mother → all daughters affected (1); het mother → affected 1/2, carrier 1/2.
  // Father unaffected (XA Y): homozygous mother → all daughters carriers (1); het mother → carrier 1/2, affected 0.
  const parents = (fatherAffected: boolean) => [
    node("i", "female"), node("m", "female", true), node("f", "male", fatherAffected),
  ];
  const links = [edge("m", "i"), edge("f", "i")];

  it("with an affected father: affected 1 and carrier 0 if she is homozygous; affected 1/2 and carrier 1/2 if het", () => {
    const r = computeRisk(parents(true), links, "i", "XLR");
    expect(valueOf(r, "Risk each daughter is affected if mother is homozygous")).toBe(1);
    expect(valueOf(r, "Risk each daughter is a carrier if mother is homozygous")).toBe(0);
    expect(valueOf(r, "Risk each daughter is affected if mother is a manifesting heterozygote")).toBe(0.5);
    expect(valueOf(r, "Risk each daughter is a carrier if mother is a manifesting heterozygote")).toBe(0.5);
  });

  it("with an unaffected father: carrier 1 if she is homozygous; carrier 1/2 and affected 0 if het", () => {
    const r = computeRisk(parents(false), links, "i", "XLR");
    expect(valueOf(r, "Risk each daughter is affected if mother is homozygous")).toBe(0);
    expect(valueOf(r, "Risk each daughter is a carrier if mother is homozygous")).toBe(1);
    expect(valueOf(r, "Risk each daughter is affected if mother is a manifesting heterozygote")).toBe(0);
    expect(valueOf(r, "Risk each daughter is a carrier if mother is a manifesting heterozygote")).toBe(0.5);
  });

  it("gives no daughter figure when the father is not recorded, because his status decides the figures", () => {
    const r = computeRisk([node("i", "female"), node("m", "female", true)], [edge("m", "i")], "i", "XLR");
    expect(r.entries).toEqual([]);
    expect(r.basis.join(" ")).toMatch(/father/i);
  });
});

describe("unknown-sex child of an affected X-linked dominant mother", () => {
  // Both sexes get 50% from a heterozygous mother when the father is unaffected, so sex is not needed.
  it("gives the same entries as a son or a daughter (50%)", () => {
    const parentLinks = [edge("m", "i"), edge("f", "i")];
    const parents = [node("m", "female", true), node("f", "male")];
    const child = computeRisk([node("i", "unknown"), ...parents], parentLinks, "i", "XLD");
    const son = computeRisk([node("i", "male"), ...parents], parentLinks, "i", "XLD");
    expect(child.entries[0]?.value).toBe(0.5);
    expect(child.entries).toEqual(son.entries);
    expect(child.confidence).toBe("inferred");
  });

  it("still gives no figure when the father is not recorded", () => {
    const r = computeRisk([node("i", "unknown"), node("m", "female", true)], [edge("m", "i")], "i", "XLD");
    expect(r.entries).toEqual([]);
  });
});
