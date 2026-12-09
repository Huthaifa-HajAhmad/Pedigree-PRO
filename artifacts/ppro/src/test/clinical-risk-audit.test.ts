import { describe, expect, it } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";
import { calculateInbreeding } from "@/lib/inbreeding";
import { autosomalKinship } from "@/lib/kinship";
import type { PedigreeNode, PedigreeEdge } from "@/features/pedigree-editor/canvas/types";

const node = (id: string, type: string, affected = false, carrier = false) => ({ id, type, affected, carrier });
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });

describe("clinical risk evidence", () => {
  it("does not invent a population risk when no evidence is available", () => {
    expect(computeRisk([node("i", "male")], [], "i", "AD").entries).toHaveLength(0);
  });
  it("uses a carrier partner instead of a population estimate for recessive offspring", () => {
    const nodes = [node("i", "female", true), node("p", "male", false, true)];
    const r = computeRisk(nodes, [edge("i", "p", "couple")], "i", "AR");
    expect(r.entries.find(e => /child.*affected/i.test(e.label))?.value).toBe(0.5);
  });
  it("calculates unknown-sex X-linked recessive risk with affected father and carrier mother", () => {
    const nodes = [node("i", "unknown"), node("f", "male", true), node("m", "female", false, true)];
    const r = computeRisk(nodes, [edge("f", "i"), edge("m", "i")], "i", "XLR");
    expect(r.entries.find(e => /affected/i.test(e.label))?.value).toBe(0.5);
  });
  it("does not accept an invalid carrier frequency", () => {
    const r = computeRisk([node("i", "male", false, true)], [], "i", "AR", 2);
    expect(r.entries).toHaveLength(0);
    expect(r.basis.join(" ")).toMatch(/frequency/i);
  });
  it("includes inbreeding of common ancestors", () => {
    const ids = ["a", "b", "c", "d", "x", "y", "z"];
    const ns = ids.map(id => ({ ...node(id, "unknown"), label: id, deceased: false, proband: false, age: "", x: 0, y: 0 })) as PedigreeNode[];
    const pairs: [string, string][] = [["a","c"],["b","c"],["a","d"],["b","d"],["c","x"],["d","x"],["x","y"],["x","z"],["y","z"]];
    const es = pairs.map(([a,b], i) => ({...edge(a,b), id: String(i)})) as PedigreeEdge[];
    expect(calculateInbreeding(ns, es)?.find(r => r.nodeId === "z")?.fValue).toBeCloseTo(0.3125);
  });
});



describe("additional inheritance cases", () => {
  it("uses both affected dominant parents under the heterozygous model", () => {
    const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female", true)];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(r.entries.find(e => /individual is affected/i.test(e.label))?.value).toBe(0.75);
  });
  it("gives a son of an affected mother both genotype scenarios, not a single guess", () => {
    const ns = [node("i", "male"), node("m", "female", true)];
    const r = computeRisk(ns, [edge("m", "i")], "i", "XLR");
    expect(r.entries.map(e => e.value)).toEqual([1, 0.5]);
    expect(r.basis.join(" ")).toMatch(/genotype/i);
  });
  it("does not invent a recessive baseline without a supplied frequency", () => {
    const r = computeRisk([node("i", "male")], [], "i", "AR");
    expect(r.entries).toHaveLength(0);
  });
});

it("includes an inbred common ancestor in shared autosomal kinship", () => {
  const ids = ["a", "b", "c", "d", "x", "u", "v", "z"];
  const ns = ids.map(id => node(id, "unknown"));
  const pairs: [string, string][] = [["a","c"],["b","c"],["a","d"],["b","d"],["c","x"],["d","x"],["x","u"],["x","v"],["u","z"],["v","z"]];
  const es = pairs.map(([a,b]) => edge(a,b));
  const kinship = autosomalKinship(ns, es);
  expect(kinship?.get("u")?.get("v")).toBeCloseTo(0.15625);
});

it("calculates risk from two affected recessive parents", () => {
  const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female", true)];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AR");
  expect(r.entries.find(e => /individual is affected/i.test(e.label))?.value).toBe(1);
});

it("does not treat an unknown recessive parent as a negative test", () => {
  const ns = [node("i", "unknown"), node("m", "female", false, true), node("f", "male")];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AR");
  expect(r.entries.find(e => /individual is affected/i.test(e.label))).toBeUndefined();
  expect(r.basis.join(" ")).toMatch(/unknown|insufficient/i);
});

it("does not report dominant risk for a pedigree with an ancestry cycle", () => {
  const ns = [node("a", "male", true), node("b", "female")];
  const r = computeRisk(ns, [edge("a", "b"), edge("b", "a")], "a", "AD");
  expect(r.entries).toEqual([]);
  expect(r.basis.join(" ")).toMatch(/invalid/i);
});

it.each(["XLR", "XLD"] as const)("does not invent a %s baseline without family evidence", mode => {
  const r = computeRisk([node("i", "male")], [], "i", mode);
  expect(r.entries).toEqual([]);
});

it("does not infer X-linked carrier status from a paternal half-uncle", () => {
  const ns = [node("i", "male"), node("m", "female"), node("gf", "male"), node("uncle", "male", true), node("other", "female")];
  const es = [edge("m", "i"), edge("gf", "m"), edge("gf", "uncle"), edge("other", "uncle")];
  expect(computeRisk(ns, es, "i", "XLR").entries).toEqual([]);
});

it("does not estimate a carrier's child risk without partner evidence or a population rate", () => {
  const r = computeRisk([node("i", "male", false, true)], [], "i", "AR");
  expect(r.entries.filter(e => /child/i.test(e.label))).toEqual([]);
});

it("does not assign a dominant recurrence probability from an affected sibling alone", () => {
  const ns = [node("i", "male"), node("s", "female", true), node("f", "male"), node("m", "female")];
  const es = [edge("f", "i"), edge("m", "i"), edge("f", "s"), edge("m", "s")];
  expect(computeRisk(ns, es, "i", "AD").entries).toEqual([]);
});

it("does not invent a carrier frequency for a carrier with an untested partner", () => {
  const ns = [node("i", "male", false, true), node("p", "female")];
  const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AR");
  expect(r.entries.filter(e => /child.*affected/i.test(e.label))).toEqual([]);
});

it("does not assign dominant sibling recurrence from an affected person alone", () => {
  const r = computeRisk([node("i", "male", true)], [], "i", "AD");
  expect(r.entries.filter(e => /sibling/i.test(e.label))).toEqual([]);
});
it("does not apply a female X-linked dominant model to an affected person of unknown sex", () => {
  const r = computeRisk([node("i", "unknown", true)], [], "i", "XLD");
  expect(r.entries).toEqual([]);
});

it("does not derive a disease risk from relatedness and carrier frequency alone", () => {
  const ns = [node("a", "male"), node("b", "female"), node("p", "male"), node("q", "female"), node("i", "unknown")];
  const es = [edge("a", "p"), edge("b", "p"), edge("a", "q"), edge("b", "q"), edge("p", "i"), edge("q", "i")];
  const r = computeRisk(ns, es, "i", "AR", 0.02);
  expect(r.entries.find(e => /individual is affected/i.test(e.label))).toBeUndefined();
});

it("does not treat an untested recessive parent as negative when a carrier rate is supplied", () => {
  const ns = [node("i", "unknown"), node("m", "female", false, true), node("f", "male")];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AR", 0.02);
  expect(r.entries.find(e => e.label === "Risk individual is affected")?.value).toBeCloseTo(0.005);
});

it("uses a known carrier partner even when a population rate is supplied", () => {
  const ns = [node("i", "male", false, true), node("p", "female", false, true)];
  const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AR", 0.02);
  expect(r.entries.find(e => /child.*affected/i.test(e.label))?.value).toBe(0.25);
});

it("does not choose the first partner when more than one is recorded", () => {
  const ns = [node("i", "male", false, true), node("p", "female", false, true), node("q", "female")];
  const r = computeRisk(ns, [edge("i", "p", "divorced"), edge("i", "q", "couple")], "i", "AR", 0.02);
  expect(r.entries.filter(e => /child.*affected/i.test(e.label))).toEqual([]);
});

it("accounts for a population-rate partner when an affected recessive parent has a child", () => {
  const r = computeRisk([node("i", "female", true)], [], "i", "AR", 0.02);
  expect(r.entries.find(e => /child.*carrier/i.test(e.label))?.value).toBeCloseTo(0.99);
});

it("does not infer offspring transmission from an affected female alone", () => {
  const r = computeRisk([node("i", "female", true)], [], "i", "XLR");
  expect(r.entries).toEqual([]);
  expect(r.basis.join(" ")).toMatch(/genotype/i);
});

it("does not assume a daughter of an affected father is unaffected when the mother is untested", () => {
  const ns = [node("i", "female"), node("f", "male", true), node("m", "female")];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "XLR");
  expect(r.entries.find(e => /obligate carrier/i.test(e.label))).toBeUndefined();
  expect(r.basis.join(" ")).toMatch(/unknown|insufficient/i);
});

it("does not assume an untested mother has no X-linked dominant variant", () => {
  const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female")];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "XLD");
  expect(r.entries).toEqual([]);
  expect(r.basis.join(" ")).toMatch(/unknown|insufficient/i);
});

it("does not classify daughters of an affected male when their mother is untested", () => {
  const r = computeRisk([node("i", "male", true)], [], "i", "XLR");
  expect(r.entries.some(e => /daughters.*carrier|sons.*not at risk/i.test(e.label))).toBe(false);
});

it("reports paternal transmission separately from a son's total XLD disease risk", () => {
  const result = computeRisk([node("father", "male", true)], [], "father", "XLD");
  expect(result.entries.find(e => /sons.*paternal/i.test(e.label))?.value).toBe(0);
  expect(result.entries.find(e => /daughters.*paternal/i.test(e.label))?.value).toBe(1);
});
it("does not classify daughters of a carrier female without paternal evidence", () => {
  const r = computeRisk([node("i", "female", false, true)], [], "i", "XLR");
  expect(r.entries.some(e => /daughter.*carrier/i.test(e.label))).toBe(false);
});

it("propagates an affected mother?s unknown genotype to unknown-sex offspring", () => {
  const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female", true)];
  const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "XLR");
  expect(r.entries).toEqual([]);
  expect(r.basis.join(" ")).toMatch(/genotype/i);
});


describe("stated assumptions for dominant and X-linked dominant figures", () => {
  it("marks an affected dominant individual's genotype as assumed, not tested", () => {
    const r = computeRisk([node("i", "male", true)], [], "i", "AD");
    expect(r.confidence).toBe("inferred");
    expect(r.basis.join(" ")).toMatch(/not tested/i);
    expect(r.basis.join(" ")).toMatch(/heterozygous/i);
  });

  it("gives a 0.75 child risk when the affected individual and a recorded partner are both affected", () => {
    const ns = [node("i", "male", true), node("p", "female", true)];
    const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AD");
    expect(r.entries.find(e => /child/i.test(e.label))?.value).toBe(0.75);
  });

  it("says that a recorded unaffected partner is assumed not to carry the variant", () => {
    const ns = [node("i", "male", true), node("p", "female")];
    const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AD");
    expect(r.basis.join(" ")).toMatch(/not to carry/i);
  });

  it("says that child figures assume no partner when none is recorded", () => {
    const r = computeRisk([node("i", "male", true)], [], "i", "AD");
    expect(r.basis.join(" ")).toMatch(/no partner is recorded/i);
  });

  it("states the heterozygous and non-carrier assumptions for an unaffected person with an affected parent", () => {
    const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(r.confidence).toBe("inferred");
    expect(r.basis.join(" ")).toMatch(/heterozygous/i);
    expect(r.basis.join(" ")).toMatch(/not to carry/i);
  });

  it("says that an unaffected person's figure is a prior risk that ignores their own status", () => {
    const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(r.basis.join(" ")).toMatch(/prior risk/i);
  });

  it("labels every dominant figure as assuming full penetrance when no penetrance is given", () => {
    const r = computeRisk([node("i", "male", true)], [], "i", "AD");
    expect(r.entries.length).toBeGreaterThan(0);
    // The affected person's own status line is not a risk figure, so only figures about relatives must state the assumption.
    for (const e of r.entries.filter((x) => x.subject === "child")) expect(e.label).toMatch(/full penetrance/i);
  });

  it("states the full-penetrance assumption for every mode that gives a figure", () => {
    expect(computeRisk([node("i", "male", true)], [], "i", "AD").basis.join(" ")).toMatch(/full penetrance/i);
    expect(computeRisk([node("i", "female", true)], [], "i", "AR", 0.02).basis.join(" ")).toMatch(/full penetrance/i);
    expect(computeRisk([node("i", "male", true)], [], "i", "XLR").basis.join(" ")).toMatch(/full penetrance/i);
    expect(computeRisk([node("i", "male", true)], [], "i", "XLD").basis.join(" ")).toMatch(/full penetrance/i);
  });

  it("does not say the mother's genotype changes an affected father's transmission", () => {
    const r = computeRisk([node("father", "male", true)], [], "father", "XLD");
    expect(r.basis.join(" ")).not.toMatch(/depend/i);
  });

  it("states that an affected female's genotype is assumed heterozygous", () => {
    const r = computeRisk([node("i", "female", true)], [], "i", "XLD");
    expect(r.confidence).toBe("inferred");
    expect(r.basis.join(" ")).toMatch(/not tested/i);
    expect(r.basis.join(" ")).toMatch(/heterozygous/i);
  });

  it("states that an affected son's risk assumes a heterozygous mother", () => {
    const r = computeRisk([node("i", "male"), node("m", "female", true)], [edge("m", "i")], "i", "XLD");
    expect(r.confidence).toBe("inferred");
    expect(r.basis.join(" ")).toMatch(/heterozygous/i);
  });

  it("does not give an X-linked dominant risk from an affected parent whose sex is not recorded", () => {
    const r = computeRisk([node("i", "unknown"), node("p", "unknown", true)], [edge("p", "i")], "i", "XLD");
    expect(r.entries).toEqual([]);
  });

  it("does not describe a recorded female as unknown-sex", () => {
    const r = computeRisk([node("i", "female")], [], "i", "XLD");
    expect(r.basis.join(" ")).not.toMatch(/sex of individual is unknown/i);
  });

  it("reports an affected father's transmission to a daughter as inherited, not as disease", () => {
    const r = computeRisk([node("i", "female"), node("f", "male", true)], [edge("f", "i")], "i", "XLD");
    expect(r.entries.find(e => /inherits the variant/i.test(e.label))?.value).toBe(1);
  });
});

it("does not infer maternal transmission from an affected grandmother's unknown genotype", () => {
  const ns = [node("i", "male"), node("m", "female"), node("gm", "female", true)];
  const r = computeRisk(ns, [edge("gm", "m"), edge("m", "i")], "i", "XLR");
  expect(r.entries).toEqual([]);
});

// Penetrance tests use p = 0.8 unless stated. Hand-worked values:
// disease figure = transmission × p; Bayes carrier chance given unaffected = prior(1−p) / (prior(1−p) + (1−prior)).
describe("penetrance (optional input, hand-worked values)", () => {
  const P80 = 0.8;
  const value = (r: ReturnType<typeof computeRisk>, label: string) => r.entries.find(e => e.label === label)?.value;

  it("keeps the old labels and the full-penetrance note when no penetrance is given", () => {
    const ns = [node("i", "male", true), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(value(r, "Risk each child inherits the variant (assumes full penetrance)")).toBe(0.5);
    expect(r.entries.some(e => /penetrance \d/.test(e.label))).toBe(false);
    expect(r.basis.join(" ")).toMatch(/No penetrance value was supplied/);
  });

  it("adds a disease figure beside each transmission figure for an affected parent (p = 0.8)", () => {
    // Child: 0.5 × 0.8 = 0.4. Sibling inherits 0.5 from the affected father, so 0.5 × 0.8 = 0.4.
    const ns = [node("i", "male", true), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, P80);
    expect(value(r, "Risk each child inherits the variant")).toBe(0.5);
    expect(value(r, "Risk each child is affected (penetrance 80%)")).toBeCloseTo(0.4, 10);
    expect(value(r, "Risk each sibling inherits the variant")).toBe(0.5);
    expect(value(r, "Risk each sibling is affected (penetrance 80%)")).toBeCloseTo(0.4, 10);
    expect(r.basis.join(" ")).toMatch(/Penetrance set to 80%\./);
  });

  it("uses the 0.75 partner transmission for the child's disease figure (p = 0.8)", () => {
    // 0.75 × 0.8 = 0.6.
    const ns = [node("i", "male", true), node("p", "female", true)];
    const r = computeRisk(ns, [edge("i", "p", "couple")], "i", "AD", undefined, P80);
    expect(value(r, "Risk each child inherits the variant")).toBe(0.75);
    expect(value(r, "Risk each child is affected (penetrance 80%)")).toBeCloseTo(0.6, 10);
  });

  it("gives a disease figure equal to transmission at p = 1", () => {
    // Two affected parents: sibling transmission 0.75 × 1 = 0.75.
    const ns = [node("i", "male", true), node("f", "male", true), node("m", "female", true)];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, 1);
    expect(value(r, "Risk each sibling is affected (penetrance 100%)")).toBe(0.75);
  });

  it("gives an unaffected person with one affected parent a posterior of 1/6 (p = 0.8)", () => {
    // Prior 0.5. Posterior = 0.5×0.2 / (0.5×0.2 + 0.5) = 0.1 / 0.6 = 1/6.
    const ns = [node("i", "male"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, P80);
    expect(value(r, "Prior risk before considering their unaffected status")).toBe(0.5);
    expect(value(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBeCloseTo(1 / 6, 10);
    expect(value(r, "Risk each child is affected if individual is affected (penetrance 80%)")).toBeCloseTo(0.4, 10);
  });

  it("gives a zero posterior at p = 1 and says an unaffected status may be pre-symptomatic", () => {
    const ns = [node("i", "male"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, 1);
    expect(value(r, "Risk individual carries the variant, given unaffected (penetrance 100%)")).toBe(0);
    expect(r.basis.join(" ")).toMatch(/pre-symptomatic/);
  });

  it("gives a posterior of 0.375 for an unaffected person with two affected parents (p = 0.8)", () => {
    // Prior 0.75. Posterior = 0.75×0.2 / (0.75×0.2 + 0.25) = 0.15 / 0.40 = 0.375.
    const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female", true)];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, P80);
    expect(value(r, "Prior risk before considering their unaffected status")).toBe(0.75);
    expect(value(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBeCloseTo(0.375, 10);
    expect(r.basis.join(" ")).toMatch(/homozygous cases are ignored/i);
  });

  it("passes an unaffected parent's posterior on to the child's prior (p = 0.8)", () => {
    // Grandfather affected → parent prior 0.5 → parent posterior 1/6.
    // Child prior = 0.5 × 1/6 = 1/12. Child posterior = (1/12)(0.2) / ((1/12)(0.2) + 11/12) = 0.2 / 11.2.
    const ns = [node("i", "male"), node("f", "male"), node("m", "female"), node("gf", "male", true)];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i"), edge("gf", "f")], "i", "AD", undefined, P80);
    expect(value(r, "Prior risk before considering their unaffected status")).toBeCloseTo(1 / 12, 10);
    expect(value(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBeCloseTo(0.2 / 11.2, 10);
  });

  it("keeps an unaffected parent as a non-carrier when no penetrance is given or p = 1", () => {
    const ns = [node("i", "male"), node("f", "male"), node("m", "female"), node("gf", "male", true)];
    const es = [edge("f", "i"), edge("m", "i"), edge("gf", "f")];
    expect(computeRisk(ns, es, "i", "AD").entries).toEqual([]);
    expect(computeRisk(ns, es, "i", "AD", undefined, 1).entries).toEqual([]);
  });

  it("keeps the recessive genotype figures and adds disease figures when penetrance is set", () => {
    const ns = [node("i", "female", true)];
    const without = computeRisk(ns, [], "i", "AR", 0.02);
    const withPenetrance = computeRisk(ns, [], "i", "AR", 0.02, P80);
    expect(withPenetrance.entries.length).toBeGreaterThan(without.entries.length);
    expect(withPenetrance.basis.join(" ")).not.toMatch(/does not use it/);
  });

  it("adds a daughter and a son disease figure beside the paternal transmission (XLD, p = 0.8)", () => {
    const r = computeRisk([node("father", "male", true)], [], "father", "XLD", undefined, P80);
    expect(value(r, "All daughters inherit the paternal X variant")).toBe(1);
    expect(value(r, "Risk each daughter is affected (penetrance 80%)")).toBeCloseTo(0.8, 10);
    expect(value(r, "Risk each son is affected (penetrance 80%)")).toBe(0);
  });

  it("adds a son disease figure beside an affected mother's transmission (XLD, p = 0.8)", () => {
    // Son: 0.5 × 0.8 = 0.4.
    const r = computeRisk([node("m", "female", true)], [], "m", "XLD", undefined, P80);
    expect(value(r, "Risk each son inherits the variant")).toBe(0.5);
    expect(value(r, "Risk each son is affected (penetrance 80%)")).toBeCloseTo(0.4, 10);
  });

  it("gives an unaffected son of an affected mother 1/6 at p = 0.8 and 0 at p = 1", () => {
    // Prior 0.5, posterior (1−p)/(2−p) = 0.2/1.2 = 1/6.
    const ns = [node("i", "male"), node("m", "female", true)];
    const at80 = computeRisk(ns, [edge("m", "i")], "i", "XLD", undefined, P80);
    expect(value(at80, "Prior risk before considering their unaffected status")).toBe(0.5);
    expect(value(at80, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBeCloseTo(1 / 6, 10);
    const at100 = computeRisk(ns, [edge("m", "i")], "i", "XLD", undefined, 1);
    expect(value(at100, "Risk individual carries the variant, given unaffected (penetrance 100%)")).toBe(0);
  });

  it("gives an unknown-sex child of two affected parents 0.75 transmission and 0.6 disease (p = 0.8)", () => {
    const ns = [node("i", "unknown"), node("f", "male", true), node("m", "female", true)];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "XLD", undefined, P80);
    expect(value(r, "Risk individual inherits the variant")).toBe(0.75);
    expect(value(r, "Risk individual is affected (penetrance 80%)")).toBeCloseTo(0.6, 10);
  });

  it("gives an unaffected daughter of an affected father a carrier chance of 1 at p = 0.8", () => {
    const ns = [node("i", "female"), node("f", "male", true)];
    const r = computeRisk(ns, [edge("f", "i")], "i", "XLD", undefined, P80);
    expect(value(r, "Prior risk before considering their unaffected status")).toBe(1);
    expect(value(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBe(1);
  });

  it("reports the conflict for an unaffected daughter of an affected father at p = 1", () => {
    const ns = [node("i", "female"), node("f", "male", true)];
    const r = computeRisk(ns, [edge("f", "i")], "i", "XLD", undefined, 1);
    expect(r.entries).toEqual([]);
    expect(r.basis.join(" ")).toMatch(/conflicts/);
  });

  it.each([0, 1.5, Number.NaN])("rejects a penetrance of %s", p => {
    const r = computeRisk([node("i", "male", true)], [], "i", "AD", undefined, p);
    expect(r.entries).toEqual([]);
    expect(r.basis.join(" ")).toMatch(/penetrance/i);
  });

  it("says homozygous cases are ignored wherever the 0.75 figure appears", () => {
    const partners = computeRisk([node("i", "male", true), node("p", "female", true)], [edge("i", "p", "couple")], "i", "AD");
    expect(partners.basis.join(" ")).toMatch(/homozygous cases are ignored/i);
    const parents = computeRisk([node("i", "unknown"), node("f", "male", true), node("m", "female", true)], [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(parents.basis.join(" ")).toMatch(/homozygous cases are ignored/i);
  });
});
