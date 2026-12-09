import { describe, expect, it } from "vitest";
import { alleleFrequency, getARCarrierProbability } from "@/lib/risk-recessive-carrier";
import { arIndexFigures } from "@/lib/risk-recessive-figures";
import type { RCalcEdge, RCalcNode } from "@/lib/risk-shared";

// A recorded unaffected parent (no parents of their own) with `k` affected children. Each child inherited the variant
// from this parent, so no new variant is assumed. The parent's population prior is Hardy-Weinberg, from carrier rate Pc.
const POP_CARRIER = 9 / 50; // q = 1/10 exactly
const Q = alleleFrequency(POP_CARRIER);

function parentWithChildren(k: number, status: "unaffected" | "unknown" = "unaffected"): { parent: RCalcNode; nodes: RCalcNode[]; edges: RCalcEdge[] } {
  const parent: RCalcNode = {
    id: "p", type: "female", affected: false, carrier: false, label: "p",
    phenotype: status, recorded: status === "unaffected", figureStatus: status,
  };
  const children: RCalcNode[] = Array.from({ length: k }, (_, i) => ({
    id: `c${i}`, type: "male", affected: true, carrier: false, label: `c${i}`,
    phenotype: "affected", recorded: true, figureStatus: "affected",
  }));
  const edges: RCalcEdge[] = children.map((c) => ({ type: "parent-child", sourceId: "p", targetId: c.id }));
  return { parent, nodes: [parent, ...children], edges };
}

// Brute force: enumerate the parent's two alleles (each a variant with chance q), their phenotype observation
// (if observed unaffected, an aa parent is unaffected with chance 1 − penetrance; if unexamined, factor is 1),
// and each affected child's choice of one allele. Keep only the cases where every child received a variant.
function bruteForce(q: number, penetrance: number, k: number, observedUnaffected = true): { affected: number; carrier: number } {
  const weight = { aa: 0, Aa: 0 };
  for (const first of [true, false]) {
    for (const second of [true, false]) {
      const variants = (first ? 1 : 0) + (second ? 1 : 0);
      const prior = (first ? q : 1 - q) * (second ? q : 1 - q);
      const phenotypeFactor = observedUnaffected && variants === 2 ? 1 - penetrance : 1;
      const childrenGetVariant = (variants / 2) ** k;
      const w = prior * phenotypeFactor * childrenGetVariant;
      if (variants === 2) weight.aa += w;
      else if (variants === 1) weight.Aa += w;
    }
  }
  const total = weight.aa + weight.Aa;
  return { affected: weight.aa / total, carrier: weight.Aa / total };
}

describe("parent of affected children: one shared posterior (q = 1/10)", () => {
  it("one affected child at penetrance 50%: carrier 18/19, two copies 1/19, passes a copy with 10/19", () => {
    const { parent, nodes, edges } = parentWithChildren(1);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const c = getARCarrierProbability(parent, edges, byId, [], [], "Parent", 0.5, POP_CARRIER);
    expect(c.carrier).toBeCloseTo(18 / 19, 10);
    expect(c.affected).toBeCloseTo(1 / 19, 10);
    expect(c.affected + c.carrier / 2).toBeCloseTo(10 / 19, 10);
  });

  // Brute force over the allele model, for several children counts and penetrances.
  it.each([
    [1, 0.5], [2, 0.5], [3, 0.5], [1, 0.8], [2, 0.8], [3, 0.25],
  ])("matches brute-force enumeration with %i affected child(ren) at penetrance %s", (k, p) => {
    const { parent, nodes, edges } = parentWithChildren(k);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const c = getARCarrierProbability(parent, edges, byId, [], [], "Parent", p, POP_CARRIER);
    const expected = bruteForce(Q, p, k);
    expect(c.carrier).toBeCloseTo(expected.carrier, 10);
    expect(c.affected).toBeCloseTo(expected.affected, 10);
  });

  // The focal person's own figures (arIndexFigures) and the parent-of-affected-child rule must give the same numbers.
  it.each([
    [1, 0.5], [2, 0.5], [1, 0.8], [3, 0.25],
  ])("agrees with the focal person's own figures with %i affected child(ren) at penetrance %s", (k, p) => {
    const { parent, nodes, edges } = parentWithChildren(k);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const viaParentRule = getARCarrierProbability(parent, edges, byId, [], [], "Parent", p, POP_CARRIER);
    const hardyWeinberg = { affected: Q * Q, carrier: 2 * Q * (1 - Q) };
    const viaOwnFigures = arIndexFigures("unaffected", hardyWeinberg.affected, hardyWeinberg.carrier, p, k);
    expect(viaOwnFigures).not.toBeNull();
    expect(viaParentRule.carrier).toBeCloseTo(viaOwnFigures!.self[0]!.value, 10);
    expect(viaParentRule.affected).toBeCloseTo(viaOwnFigures!.self[1]!.value, 10);
  });

  // Full penetrance: the record cannot hide a two-copy parent, so the parent stays an obligate carrier.
  it("full penetrance: obligate carrier (carrier 1, no two copies)", () => {
    const { parent, nodes, edges } = parentWithChildren(1);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    expect(getARCarrierProbability(parent, edges, byId, [], [], "Parent", undefined, POP_CARRIER)).toEqual({ carrier: 1, affected: 0 });
  });

  // Unexamined parent: phenotype is not observed, so no (1 − penetrance) factor applies at any penetrance.
  // For k = 1, q = 1/10: P(aa) = q = 1/10, P(Aa) = 1 − q = 9/10, transmission = (1 + q) / 2 = 11/20.
  it.each([undefined, 1, 0.5])("unexamined parent with 1 affected child (penetrance %s): carrier 9/10, two copies 1/10, transmits 11/20", (p) => {
    const { parent, nodes, edges } = parentWithChildren(1, "unknown");
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const c = getARCarrierProbability(parent, edges, byId, [], [], "Parent", p, POP_CARRIER);
    expect(c.carrier).toBeCloseTo(9 / 10, 10);
    expect(c.affected).toBeCloseTo(1 / 10, 10);
    expect(c.affected + c.carrier / 2).toBeCloseTo(11 / 20, 10);
  });

  it.each([
    [1, undefined], [2, undefined], [3, undefined], [1, 0.5], [2, 0.5], [3, 0.25],
  ])("unexamined parent matches brute-force enumeration with %i affected child(ren) at penetrance %s", (k, p) => {
    const { parent, nodes, edges } = parentWithChildren(k, "unknown");
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const c = getARCarrierProbability(parent, edges, byId, [], [], "Parent", p, POP_CARRIER);
    const expected = bruteForce(Q, p ?? 1, k, false);
    expect(c.carrier).toBeCloseTo(expected.carrier, 10);
    expect(c.affected).toBeCloseTo(expected.affected, 10);
  });

  it.each([
    [1, undefined], [2, undefined], [1, 0.5], [3, 0.25],
  ])("unexamined parent agrees with focal person own figures with %i affected child(ren) at penetrance %s", (k, p) => {
    const { parent, nodes, edges } = parentWithChildren(k, "unknown");
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const viaParentRule = getARCarrierProbability(parent, edges, byId, [], [], "Parent", p, POP_CARRIER);
    const hardyWeinberg = { affected: Q * Q, carrier: 2 * Q * (1 - Q) };
    const viaOwnFigures = arIndexFigures("unknown", hardyWeinberg.affected, hardyWeinberg.carrier, p, k);
    expect(viaOwnFigures).not.toBeNull();
    expect(viaParentRule.carrier).toBeCloseTo(viaOwnFigures!.self[0]!.value, 10);
    expect(viaParentRule.affected).toBeCloseTo(viaOwnFigures!.self[1]!.value, 10);
  });
});
