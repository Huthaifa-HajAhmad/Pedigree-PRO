import { alleleFrequency, getARCarrierProbability, NO_CARRIAGE, ParentCarriage } from "./risk-recessive-carrier";
import { affectedChildEvidence, arIndexFigures, childLabels } from "./risk-recessive-figures";
import {
  assumedNoRisk,
  genotypeEntries,
  getParents,
  pct,
  RCalcNode,
  RiskContext,
  RiskResult,
  statusBasis,
  UNAFFECTED_CONFLICT,
} from "./risk-shared";

// Chance that a parent passes one variant copy to the child. An affected parent has two copies, so passes one with
// probability 1. A carrier passes it with probability 1/2. A recorded unaffected parent can also have two copies,
// which adds their two-copy chance. An untested parent passes a copy with chance q, the allele frequency
// (Hardy-Weinberg: two copies q² plus one copy 2q(1 − q) passed half the time, which sums to q).
function arTransmission(parent: RCalcNode | undefined, carriage: ParentCarriage, popCarrier: number): number {
  if (parent?.affected) return 1;
  if (carriage.carrier > 0) return carriage.affected + carriage.carrier / 2;
  return alleleFrequency(popCarrier);
}

// A parent with an affected child (a sibling of the focal person is also their child) already has their chance from
// getARCarrierProbability. That chance is an obligate carrier, except for a recorded unaffected parent with incomplete
// penetrance. Such a parent may have two copies, so their conditioned chance is kept. This only adds the basis note,
// and only for parents who are obligate carriers.
function isObligate(carriage: ParentCarriage): boolean {
  return carriage.carrier === 1 && carriage.affected === 0;
}

function noteFullSibling(name: string, c0: ParentCarriage, c1: ParentCarriage, basis: string[]): void {
  if (!isObligate(c0) || !isObligate(c1)) return;
  if (basis.some((b) => b.includes("inferred as obligate"))) return;
  basis.push(`Sibling (${name}) is affected — both parents inferred as obligate carriers.`);
}

function noteHalfSibling(name: string, parent: RCalcNode, carriage: ParentCarriage, basis: string[]): void {
  if (!isObligate(carriage)) return;
  if (basis.some((b) => b.includes("half-sibling"))) return;
  basis.push(`Half-sibling (${name}) is affected — ${parent.label || "shared parent"} inferred as obligate carrier.`);
}

function noteSiblingEvidence(
  ctx: RiskContext,
  p0: RCalcNode | undefined,
  p1: RCalcNode | undefined,
  carriers: { c0: ParentCarriage; c1: ParentCarriage },
  basis: string[],
): void {
  if (!p0 || !p1) return;
  for (const sib of ctx.siblings) {
    if (!sib.affected) continue;
    const name = sib.label || sib.id;
    const sharedParents = getParents(sib.id, ctx.edges).filter((id) => id === p0.id || id === p1.id);
    if (sharedParents.length === 2) {
      noteFullSibling(name, carriers.c0, carriers.c1, basis);
    } else if (sharedParents.length === 1) {
      const sharedIsP0 = sharedParents[0] === p0.id;
      noteHalfSibling(name, sharedIsP0 ? p0 : p1, sharedIsP0 ? carriers.c0 : carriers.c1, basis);
    }
  }
}

// Kinship coefficient between the two parents. Related parents with no carrier status cannot give a disease figure.
function parentsRelatedWithoutCarrierStatus(ctx: RiskContext, p0: RCalcNode | undefined, p1: RCalcNode | undefined): boolean {
  const F = p0 && p1 ? (ctx.kinship.get(p0.id)?.get(p1.id) ?? 0) : 0;
  return F > 0 && !(p0?.carrier && p1?.carrier);
}

// The person is not known to be affected, and is not a known carrier. Each parent's transmission comes from the family history.
// The figures depend on the person's status: a recorded unaffected person is conditioned on being unaffected.
export function arUnaffectedIndex(ctx: RiskContext, popCarrier: number, basis: string[], mathSteps: string[]): RiskResult {
  const { parents, edges, byId } = ctx;
  const p0 = parents[0];
  const p1 = parents[1];
  basis.push(...statusBasis(ctx.node.figureStatus, ctx.penetrance));
  const c0 = p0 ? getARCarrierProbability(p0, edges, byId, basis, mathSteps, p0.label || "Parent 1", ctx.penetrance, popCarrier) : NO_CARRIAGE;
  const c1 = p1 ? getARCarrierProbability(p1, edges, byId, basis, mathSteps, p1.label || "Parent 2", ctx.penetrance, popCarrier) : NO_CARRIAGE;
  noteSiblingEvidence(ctx, p0, p1, { c0, c1 }, basis);

  if (parentsRelatedWithoutCarrierStatus(ctx, p0, p1)) {
    return assumedNoRisk("Relatedness and carrier frequency alone are insufficient to determine this disease risk.");
  }

  const affectedParent = !!p0?.affected || !!p1?.affected;
  const bothCarriers = c0.carrier === 1.0 && c1.carrier === 1.0 && !affectedParent;
  if (bothCarriers) return arBothCarriers(ctx, popCarrier, basis, mathSteps);
  if (!affectedParent && c0.carrier === 0 && c1.carrier === 0) return arNoFamilyEvidence(ctx, popCarrier, basis, mathSteps);
  return arPartialEvidence(ctx, popCarrier, { p0, p1, c0, c1 }, basis, mathSteps);
}

// Both parents are known or obligate carriers, neither affected: the person's own figures and their children's figures.
function arBothCarriers(ctx: RiskContext, popCarrier: number, basis: string[], mathSteps: string[]): RiskResult {
  mathSteps.push("P(individual affected) = P(parent 1 carrier) * P(parent 2 carrier) * 0.25 = 1 * 1 * 0.25 = 25%");
  if (!basis.some((b) => b.includes("carrier") || b.includes("obligate"))) {
    basis.push("Both parents are known/obligate carriers.");
  }
  const figures = arIndexFigures(ctx.node.figureStatus, 0.25, 0.5, ctx.penetrance, affectedChildEvidence(ctx));
  if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  return {
    entries: [
      ...figures.self,
      ...genotypeEntries(childLabels("partner pop. rate"), figures.transmit * alleleFrequency(popCarrier), ctx.penetrance, "child"),
    ],
    basis, confidence: "strong", mathSteps,
  };
}

// No parent has any evidence of carrying the variant: the population carrier rate is the only estimate.
// Each untested parent passes a variant copy with chance q, so the person has two copies with chance q².
function arNoFamilyEvidence(ctx: RiskContext, popCarrier: number, basis: string[], mathSteps: string[]): RiskResult {
  const q = alleleFrequency(popCarrier);
  mathSteps.push(`P(individual affected) = q^2 = ${pct(q * q)}`);
  basis.push("No family history data — using population carrier rate.");
  const figures = arIndexFigures(ctx.node.figureStatus, q * q, 2 * q * (1 - q), ctx.penetrance, affectedChildEvidence(ctx));
  if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  return { entries: figures.self, basis, confidence: "assumed", mathSteps };
}

// At least one parent is affected or has some carrier evidence. The other parent may be untested (population rate).
// The individual's carrier and affected chances come from both parents' transmission chances.
function arPartialEvidence(
  ctx: RiskContext,
  popCarrier: number,
  parentState: { p0: RCalcNode | undefined; p1: RCalcNode | undefined; c0: ParentCarriage; c1: ParentCarriage },
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const { p0, p1, c0, c1 } = parentState;
  const t0 = arTransmission(p0, c0, popCarrier);
  const t1 = arTransmission(p1, c1, popCarrier);
  const affected = t0 * t1;
  const carrier = t0 * (1 - t1) + (1 - t0) * t1;
  mathSteps.push(`P(individual affected) = P(parent 1 transmits) * P(parent 2 transmits) = ${pct(t0)} * ${pct(t1)} = ${pct(affected)}`);
  mathSteps.push(`P(individual is a carrier) = ${pct(carrier)}`);

  if (p0?.affected || p1?.affected) {
    basis.push("An affected parent is assumed to have two variant copies, so passes the variant on with probability 1.");
  } else if (!basis.some((b) => b.includes("carrier"))) {
    basis.push("One parent identified as carrier.");
  }
  if ((!p0?.affected && c0.carrier === 0) || (!p1?.affected && c1.carrier === 0)) {
    basis.push("A parent with no family evidence is assumed to carry the variant at the population carrier rate.");
  }
  const figures = arIndexFigures(ctx.node.figureStatus, affected, carrier, ctx.penetrance, affectedChildEvidence(ctx));
  if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  const partial = [c0, c1].some((c) => c.carrier > 0 && c.carrier < 1);
  return {
    entries: [
      ...figures.self,
      ...genotypeEntries(childLabels("partner pop. rate"), figures.transmit * alleleFrequency(popCarrier), ctx.penetrance, "child"),
    ],
    basis,
    confidence: partial ? "inferred" : "strong",
    mathSteps,
  };
}
