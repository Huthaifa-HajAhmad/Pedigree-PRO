import { describe, expect, it } from "vitest";
import { computeRisk, type RiskEntry, type RiskResult } from "@/lib/risk-calculator";
import { memberFigure } from "@/features/pedigree-editor/panels/MemberRiskList";

// Each risk entry says what kind of figure it is, so the UI never has to read the label text to find it.
const node = (id: string, type: string, affected = false, carrier = false) => ({ id, type, affected, carrier });
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const kindOf = (r: RiskResult, label: string) => r.entries.find(e => e.label === label)?.kind;

describe("risk entry kinds", () => {
  it("marks an affected dominant parent's child inheritance as transmission and the child's disease as disease", () => {
    const ns = [node("i", "male", true), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, 0.8);
    expect(kindOf(r, "Risk each child inherits the variant")).toBe("transmission");
    expect(kindOf(r, "Risk each child is affected (penetrance 80%)")).toBe("disease");
  });

  it("marks an unaffected dominant person's prior and posterior figures as prior and posterior", () => {
    const ns = [node("i", "male"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD", undefined, 0.8);
    expect(kindOf(r, "Prior risk before considering their unaffected status")).toBe("prior");
    expect(kindOf(r, "Risk individual carries the variant, given unaffected (penetrance 80%)")).toBe("posterior");
  });

  it("marks the full-penetrance figure for an unaffected dominant person as prior, not disease", () => {
    const ns = [node("i", "male"), node("f", "male", true), node("m", "female")];
    const r = computeRisk(ns, [edge("f", "i"), edge("m", "i")], "i", "AD");
    expect(kindOf(r, "Risk individual is affected (assumes full penetrance)")).toBe("prior");
  });

  it("marks an X-linked dominant daughter's inherited variant as transmission", () => {
    const r = computeRisk([node("i", "female"), node("f", "male", true)], [edge("f", "i")], "i", "XLD");
    expect(kindOf(r, "Risk individual inherits the variant (assumes full penetrance)")).toBe("transmission");
  });

  it("marks an affected recessive person's own recorded status as posterior", () => {
    const r = computeRisk([node("i", "female", true)], [], "i", "AR", 0.02, 0.8);
    expect(kindOf(r, "Individual is affected")).toBe("posterior");
  });

  it("marks an affected recessive person's child genotype as transmission and the child's disease as disease", () => {
    const r = computeRisk([node("i", "female", true)], [], "i", "AR", 0.02, 0.8);
    expect(kindOf(r, "Risk each child has two variant copies (partner pop. rate)")).toBe("transmission");
    expect(kindOf(r, "Risk each child is affected (penetrance 80%)")).toBe("disease");
  });

  it("marks a carrier's own recorded status as posterior", () => {
    const r = computeRisk([node("i", "male", false, true), node("p", "female")], [edge("i", "p", "couple")], "i", "AR", 0.02);
    expect(kindOf(r, "Individual is a carrier")).toBe("posterior");
  });

  it("marks a recessive carrier-given-unaffected figure as posterior", () => {
    // Both parents are carriers: 2/3 carrier given unaffected (see the sibling-of-affected rule).
    const ns = [{ ...node("i", "male"), phenotypeStatus: "unaffected" as const }, node("m", "female", false, true), node("f", "male", false, true)];
    const r = computeRisk(ns, [edge("m", "i"), edge("f", "i")], "i", "AR");
    expect(kindOf(r, "Risk individual is a carrier (given unaffected)")).toBe("posterior");
  });
});

describe("member figure is the person's own figure", () => {
  const figure = (label: string, kind: RiskEntry["kind"], subject: RiskEntry["subject"], value = 0.08): RiskEntry => ({
    label, value, percent: `${Math.round(value * 100)}%`, tier: "low", kind, subject,
  });
  const resultOf = (entries: RiskEntry[]): RiskResult => ({ entries, basis: [], confidence: "inferred" });

  it("uses the person's own disease figure when penetrance is set, and never a child's figure", () => {
    const r = resultOf([figure("Risk each child is affected (penetrance 80%)", "disease", "child", 0.4), figure("Chance of the affected state", "disease", "self", 0.08)]);
    expect(memberFigure(r)?.percent).toBe("8%");
  });

  it("shows no figure when the only figures are about children", () => {
    const r = resultOf([figure("Risk each child inherits the variant", "transmission", "child", 0.5)]);
    expect(memberFigure(r)).toBeNull();
  });

  it("prefers a posterior figure when there is no own disease figure", () => {
    const r = resultOf([figure("Prior risk before considering their unaffected status", "prior", "self", 0.5), figure("Risk individual carries the variant, given unaffected", "posterior", "self", 0.17)]);
    expect(memberFigure(r)?.percent).toBe("17%");
  });

  it("falls back to the first own figure when there is no disease or posterior figure", () => {
    const r = resultOf([figure("Prior risk", "prior", "self", 0.5)]);
    expect(memberFigure(r)?.percent).toBe("50%");
  });

  it("shows the range of two own disease figures that are alternative scenarios, such as 50–100%", () => {
    const r = resultOf([
      figure("Risk each son is affected if mother is homozygous", "disease", "self", 1),
      figure("Risk each son is affected if mother is a manifesting heterozygote", "disease", "self", 0.5),
    ]);
    expect(memberFigure(r)?.percent).toBe("50–100%");
    expect(memberFigure(r)?.value).toBe(1);
  });
});
