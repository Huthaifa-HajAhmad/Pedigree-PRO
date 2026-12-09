import { describe, expect, it } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";
import { autosomalKinship, xLinkedKinship } from "@/lib/kinship";

// Hand-worked figures for the clinical audit findings. Each test states its arithmetic.
const node = (id: string, type: string, affected = false, carrier = false) => ({ id, type, affected, carrier });
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const P80 = 0.8;

const valueOf = (r: ReturnType<typeof computeRisk>, label: string) => r.entries.find(e => e.label === label)?.value;
const valueMatching = (r: ReturnType<typeof computeRisk>, pattern: RegExp) => r.entries.find(e => pattern.test(e.label))?.value;

// Allele frequency q for a carrier rate of 2%: Pc = 2q(1 − q). An untested parent passes a variant copy with chance q.
const Q_AT_2PCT = (1 - Math.sqrt(1 - 2 * 0.02)) / 2;

describe("finding 1: an affected parent passes the variant on with probability 1", () => {
  // Affected parent: transmits 1. Untested parent: transmits q (was 0.01 = Pc/2 before the untested-parent change).
  // Child affected = 1 × q. Child carrier (heterozygous) = 1 × (1 − q).
  it.each([
    ["mother affected", [node("i", "unknown"), node("m", "female", true), node("f", "male")]],
    ["father affected", [node("i", "unknown"), node("m", "female"), node("f", "male", true)]],
  ])("with one affected parent and one untested parent (%s), carrier 1 − q and affected q", (_name, ns) => {
    const r = computeRisk(ns, [edge("m", "i"), edge("f", "i")], "i", "AR", 0.02);
    expect(valueOf(r, "Risk individual is a carrier")).toBeCloseTo(1 - Q_AT_2PCT, 10);
    expect(valueOf(r, "Risk individual is affected")).toBeCloseTo(Q_AT_2PCT, 10);
  });

  // Inferred carrier: mother is 50% carrier (her mother is a carrier). Her transmission is 0.5 × 1/2 = 0.25.
  // Untested father transmits q. Child affected = 0.25 × q (was 0.25 × 0.01 = 0.0025).
  it("uses the inferred 50% carrier chance of a mother whose mother is a carrier, instead of dropping it", () => {
    const ns = [node("i", "unknown"), node("m", "female"), node("f", "male"), node("gm", "female", false, true)];
    const r = computeRisk(ns, [edge("m", "i"), edge("f", "i"), edge("gm", "m")], "i", "AR", 0.02);
    expect(valueOf(r, "Risk individual is affected")).toBeCloseTo(0.25 * Q_AT_2PCT, 10);
    expect(r.basis.join(" ")).not.toMatch(/no family history/i);
  });
});

describe("finding 2: a carrier with a related partner keeps a child figure", () => {
  // i and p are first cousins: φ(i, p) = φ(s1, s2)/4 = (1/4)/4 = 1/16.
  // Partner passes a copy with chance φ + (1 − 2φ) × q = 1/16 + (7/8) q (was 1/16 + (7/8) × 0.01 = 0.07125 before the change).
  // Child affected = 1/2 (from i) × that chance.
  it("gives child affected = 1/2 × (φ + (1 − 2φ) × q) for a carrier with a first-cousin partner", () => {
    const ns = [
      node("gA", "male"), node("gB", "female"),
      node("s1", "female"), node("s2", "male"),
      node("U", "male"), node("V", "female"),
      node("i", "male", false, true), node("p", "female"),
    ];
    const es = [
      edge("gA", "s1"), edge("gB", "s1"), edge("gA", "s2"), edge("gB", "s2"),
      edge("s1", "i"), edge("U", "i"), edge("s2", "p"), edge("V", "p"),
      edge("i", "p", "couple"),
    ];
    const r = computeRisk(ns, es, "i", "AR", 0.02);
    expect(valueMatching(r, /child.*affected/i)).toBeCloseTo(0.5 * (1 / 16 + (7 / 8) * Q_AT_2PCT), 10);
    expect(r.basis.join(" ")).toMatch(/approximat/i);
  });
});

describe("finding 3: an unaffected daughter of an affected mother gets the same figure as a son", () => {
  it("gives the daughter 50% from a heterozygous mother, the same entries as the son", () => {
    const parents = [node("m", "female", true), node("f", "male")];
    const parentLinks = [edge("m", "i"), edge("f", "i")];
    const son = computeRisk([node("i", "male"), ...parents], parentLinks, "i", "XLD");
    const daughter = computeRisk([node("i", "female"), ...parents], parentLinks, "i", "XLD");
    expect(son.entries[0]?.value).toBe(0.5);
    expect(daughter.entries).toEqual(son.entries);
    expect(daughter.confidence).toBe(son.confidence);
    expect(daughter.entries.length).toBeGreaterThan(0);
  });
});

describe("finding 5: penetrance applies to recessive disease figures", () => {
  it("gives the disease figure for an unaffected person with an affected mother (carrier rate 2%, p = 0.8)", () => {
    // Genotype figure q (the untested father's transmission). Disease figure q × 0.8.
    const ns = [node("i", "unknown"), node("m", "female", true), node("f", "male")];
    const r = computeRisk(ns, [edge("m", "i"), edge("f", "i")], "i", "AR", 0.02, P80);
    expect(valueMatching(r, /is affected \(penetrance 80%\)/)).toBeCloseTo(0.8 * Q_AT_2PCT, 10);
  });

  it("gives the disease figure for an affected recessive person's children (carrier rate 2%, p = 0.8)", () => {
    // Child genotype = the partner passes a copy with chance q. Disease figure = q × 0.8.
    const r = computeRisk([node("i", "female", true)], [], "i", "AR", 0.02, P80);
    expect(valueMatching(r, /child.*is affected \(penetrance 80%\)/)).toBeCloseTo(0.8 * Q_AT_2PCT, 10);
  });

  it("gives the disease figure for an X-linked recessive son of a carrier mother (p = 0.8)", () => {
    // Mother is a known carrier: son affected genotype 1/2. Disease figure 1/2 × 0.8 = 0.4.
    const r = computeRisk([node("i", "male"), node("m", "female", false, true)], [edge("m", "i")], "i", "XLR", undefined, P80);
    expect(valueMatching(r, /is affected \(penetrance 80%\)/)).toBeCloseTo(0.4, 10);
  });

  it("says carrier figures assume full penetrance when penetrance is below 100%, and no longer says it does not apply", () => {
    const ns = [node("i", "unknown"), node("m", "female", true), node("f", "male")];
    const r = computeRisk(ns, [edge("m", "i"), edge("f", "i")], "i", "AR", 0.02, P80);
    expect(r.basis.join(" ")).toMatch(/carrier.*full penetrance/i);
    expect(r.basis.join(" ")).not.toMatch(/does not use it/i);
  });
});

describe("finding 6: edges to a deleted person are skipped", () => {
  it("still computes an affected dominant figure when a parent-child edge points at a missing parent", () => {
    const ns = [node("i", "male", true), node("f", "male")];
    const es = [edge("f", "i"), edge("ghost", "i")];
    const r = computeRisk(ns, es, "i", "AD");
    expect(valueMatching(r, /child/i)).toBe(0.5);
    expect(r.basis.join(" ")).not.toMatch(/invalid/i);
  });

  const people = [{ id: "f", type: "male" }, { id: "i", type: "male" }];
  const real = [{ type: "parent-child", sourceId: "f", targetId: "i" }];
  const stale = [...real, { type: "parent-child", sourceId: "ghost", targetId: "i" }, { type: "parent-child", sourceId: "f", targetId: "gone" }];

  it("builds the autosomal kinship table as if the stale edges were absent", () => {
    expect(autosomalKinship(people, stale)).toEqual(autosomalKinship(people, real));
    expect(autosomalKinship(people, stale)).not.toBeNull();
  });

  it("builds the X-linked kinship table as if the stale edges were absent", () => {
    expect(xLinkedKinship(people, stale)).toEqual(xLinkedKinship(people, real));
  });

  it("still reports an ancestry cycle as invalid", () => {
    const cycle = [{ type: "parent-child", sourceId: "f", targetId: "i" }, { type: "parent-child", sourceId: "i", targetId: "f" }];
    expect(autosomalKinship(people, cycle)).toBeNull();
  });
});

describe("finding 7: unaffected parents of an affected child are not updated by that child", () => {
  it("states the limitation when penetrance is below 100% and a parent is unaffected", () => {
    const ns = [node("i", "male", true), node("f", "male"), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, P80);
    expect(r.basis.join(" ")).toMatch(/unaffected parents of an affected child are not updated/i);
  });
});
