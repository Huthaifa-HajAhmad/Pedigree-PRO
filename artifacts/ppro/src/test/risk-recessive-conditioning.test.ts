import { describe, expect, it } from "vitest";
import { computeRisk } from "@/lib/risk-calculator";
import { getARCarrierProbability } from "@/lib/risk-recessive-carrier";
import type { RCalcEdge, RCalcNode } from "@/lib/risk-shared";

// Hand-worked figures for autosomal recessive (AR) families. Pc = 9/50 gives allele frequency q = 1/10 exactly,
// because Pc = 2q(1 − q). Penetrance 1/2 is the "p = 1/2" case in the worked examples below.
const PC = 9 / 50;

type Status = "affected" | "unaffected" | "unknown";
const rnode = (id: string, status: Status, carrier = false): RCalcNode => ({
  id, type: "male", affected: status === "affected", carrier, label: id,
  phenotype: status, recorded: status !== "unknown", figureStatus: status,
});
const parentOf = (parent: string, child: string): RCalcEdge => ({ type: "parent-child", sourceId: parent, targetId: child });

// What one parent passes on, as the carrier module works it out for that parent.
function carriageOf(parent: RCalcNode, nodes: RCalcNode[], edges: RCalcEdge[], penetrance: number | undefined, popCarrier: number | undefined = PC) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return getARCarrierProbability(parent, edges, byId, [], [], "Parent", penetrance, popCarrier);
}

// Person-level figures from the public calculator. Labels and values are what the panel shows.
type Shape = { id: string; type: string; affected: boolean; carrier: boolean; phenotypeStatus?: Status };
const person = (id: string, type: string, status?: Status): Shape => ({
  id, type, affected: status === "affected", carrier: false,
  ...(status === undefined ? {} : { phenotypeStatus: status }),
});
const edge = (sourceId: string, targetId: string, type = "parent-child") => ({ sourceId, targetId, type });
const valueStarting = (entries: { label: string; value: number; subject: string }[], prefix: string, subject = "self") =>
  entries.find((e) => e.subject === subject && e.label.startsWith(prefix))?.value;

// Item 2: a recorded unaffected parent whose own parent is a carrier. The 1/2 carrier chance is conditioned
// on being unaffected. Two copies from both carrier-grandparent routes are q/2 = 1/20, which can be unaffected only
// when penetrance is below 100%. Denominator at penetrance 1/2: 1 − (1/20)(1/2) = 39/40.
describe("AR item 2: recorded unaffected parent with a carrier grandparent", () => {
  // Carrier = (1/2) / (39/40) = 20/39. Two copies = (1/20 × 1/2) / (39/40) = 1/39.
  it("penetrance 50%: carrier 20/39 and two copies 1/39", () => {
    const grand = rnode("g", "unknown", true);
    const parent = rnode("p", "unaffected");
    const c = carriageOf(parent, [grand, parent], [parentOf("g", "p")], 0.5);
    expect(c.carrier).toBeCloseTo(20 / 39, 10);
    expect(c.affected).toBeCloseTo(1 / 39, 10);
  });

  // Full penetrance: no two-copy parent can be unaffected, so the carrier chance is (1/2) / (1 − q/2) = 10/19.
  // The brief said "full penetrance keeps 1/2", which the stated formula does not give; this follows the formula (see report).
  it("full penetrance: carrier (1/2) / (1 − q/2) = 10/19 and no two copies", () => {
    const grand = rnode("g", "unknown", true);
    const parent = rnode("p", "unaffected");
    const c = carriageOf(parent, [grand, parent], [parentOf("g", "p")], undefined);
    expect(c.carrier).toBeCloseTo(10 / 19, 10);
    expect(c.affected).toBe(0);
  });

  // A parent with no stored status is not conditioned on anything, so the plain 1/2 stands.
  it("parent with no recorded status keeps the plain 1/2", () => {
    const grand = rnode("g", "unknown", true);
    const parent = rnode("p", "unknown");
    const c = carriageOf(parent, [grand, parent], [parentOf("g", "p")], 0.5);
    expect(c.carrier).toBeCloseTo(0.5, 10);
    expect(c.affected).toBe(0);
  });
});

// Item 4: a recorded unaffected parent of an affected child, from the Hardy-Weinberg prior (aa q², Aa 2q(1 − q)).
// Unnormalised: Aa = 2q(1 − q) × 1/2 = q(1 − q), aa = q²(1 − p). At q = 1/10, p = 1/2: Aa = 9/100 and aa = 1/200,
// so carrier 18/19, two copies 1/19, passes a copy with 18/19 × 1/2 + 1/19 = 10/19.
// (The earlier penetrance-weighted rule gave 10/11, 1/11 and 6/11; the old obligate rule gave carrier 1, passing 1/2.)
describe("AR item 4: recorded unaffected parent of an affected child", () => {
  const parent = rnode("p", "unaffected");
  const affectedChild = rnode("c", "affected");

  it("penetrance 50%: carrier 18/19, two copies 1/19, passes a copy with 10/19", () => {
    const c = carriageOf(parent, [parent, affectedChild], [parentOf("p", "c")], 0.5);
    expect(c.carrier).toBeCloseTo(18 / 19, 10);
    expect(c.affected).toBeCloseTo(1 / 19, 10);
    expect(c.affected + c.carrier / 2).toBeCloseTo(10 / 19, 10);
  });

  // Full penetrance: the parent must be a carrier, as before.
  it("full penetrance: the parent stays an obligate carrier (carrier 1, no two copies)", () => {
    const c = carriageOf(parent, [parent, affectedChild], [parentOf("p", "c")], undefined);
    expect(c).toEqual({ carrier: 1, affected: 0 });
  });

  // Without a recorded unaffected status, the parent's phenotype is unexamined, so no (1 − p) factor applies:
  // with Pc = 9/50 (q = 1/10) and 1 affected child, P(aa) = q = 1/10 and P(Aa) = 1 − q = 9/10 at any penetrance.
  it("no recorded status with population rate: carrier 9/10 and two copies 1/10 at any penetrance", () => {
    const untested = rnode("p", "unknown");
    const atPartial = carriageOf(untested, [untested, affectedChild], [parentOf("p", "c")], 0.5);
    expect(atPartial.carrier).toBeCloseTo(9 / 10, 10);
    expect(atPartial.affected).toBeCloseTo(1 / 10, 10);
    const atFull = carriageOf(untested, [untested, affectedChild], [parentOf("p", "c")], undefined);
    expect(atFull.carrier).toBeCloseTo(9 / 10, 10);
    expect(atFull.affected).toBeCloseTo(1 / 10, 10);
  });

  // Zero population carrier rate gives no prior weight, so the obligate fallback stays safe.
  it("no recorded status with zero population carrier rate: stays an obligate carrier (carrier 1)", () => {
    const untested = rnode("p", "unknown");
    const c = carriageOf(untested, [untested, affectedChild], [parentOf("p", "c")], 0.5, 0);
    expect(c).toEqual({ carrier: 1, affected: 0 });
  });

  // The conditioned figures need the population rate for q, so without it the old obligate rule still applies.
  it("no population carrier rate: stays an obligate carrier (carrier 1)", () => {
    const byId = new Map([[parent.id, parent], [affectedChild.id, affectedChild]]);
    const c = getARCarrierProbability(parent, [parentOf("p", "c")], byId, [], [], "Parent", 0.5, undefined);
    expect(c).toEqual({ carrier: 1, affected: 0 });
  });
});

// Item 3: an untested parent passes a variant copy with chance q, not Pc/2. Under Hardy-Weinberg, a carrier passes
// it with 1/2 and a two-copy parent with 1, so the total is 2q(1 − q)/2 + q² = q.
describe("AR item 3: untested parents pass a variant copy with chance q = 1/10", () => {
  // Two untested parents: the person has two copies with chance q² = 1/100 (was Pc²/4 = 0.0081).
  it("no family evidence: two copies = q² = 1/100 (was 0.0081)", () => {
    const r = computeRisk(
      [person("m", "female"), person("f", "male"), person("i", "male")],
      [edge("m", "i"), edge("f", "i")], "i", "AR", PC,
    );
    expect(valueStarting(r.entries, "Risk individual is affected")).toBeCloseTo(0.01, 10);
  });

  // An affected person whose partner is untested: each child is affected with chance q = 1/10 (was Pc/2 = 9/100).
  it("affected individual with an untested partner: each child is affected with chance q = 1/10 (was 0.09)", () => {
    const r = computeRisk(
      [person("i", "male", "affected"), person("p", "female")],
      [edge("i", "p", "couple")], "i", "AR", PC,
    );
    expect(valueStarting(r.entries, "Risk each child is affected", "child")).toBeCloseTo(0.1, 10);
  });

  // One carrier parent and one untested parent: the untested parent passes a copy with chance q, so the person is
  // affected with chance 1/2 × q = 1/20 (was 1/2 × Pc/2 = 0.045).
  it("one carrier and one untested parent: affected with chance 1/2 × q = 1/20 (was 0.045)", () => {
    const r = computeRisk(
      [{ ...person("m", "female"), carrier: true }, person("f", "male"), person("i", "male")],
      [edge("m", "i"), edge("f", "i")], "i", "AR", PC,
    );
    expect(valueStarting(r.entries, "Risk individual is affected")).toBeCloseTo(0.05, 10);
  });
});
