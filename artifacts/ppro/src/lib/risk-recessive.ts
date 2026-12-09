import {
  assumedNoRisk,
  entry,
  genotypeEntries,
  getParents,
  getPartner,
  pct,
  RiskContext,
  RiskResult,
  UNAFFECTED_CONFLICT,
} from "./risk-shared";
import { affectedChildEvidence, arIndexFigures, childLabels } from "./risk-recessive-figures";
import { arUnaffectedIndex } from "./risk-recessive-unaffected";
import { alleleFrequency } from "./risk-recessive-carrier";

// ─── Autosomal recessive (AR) ─────────────────────────────────────────────────

const CHILD_EVIDENCE_BASIS = "Affected child(ren) are used: each child needs a variant copy from this person, so no new variant is assumed.";

export function calcAR(ctx: RiskContext): RiskResult {
  const result = arFigures(ctx);
  if (affectedChildEvidence(ctx) === 0 || result.entries.length === 0) return result;
  return { ...result, basis: [...result.basis, CHILD_EVIDENCE_BASIS] };
}

function arFigures(ctx: RiskContext): RiskResult {
  const { node, parents, popCarrier } = ctx;
  if (node.affected || node.carrier) {
    const partnerResult = arPartnerRisk(ctx);
    if (partnerResult) return partnerResult;
  } else if (parents.length === 2) {
    const parentResult = arTwoParentRisk(ctx);
    if (parentResult) return parentResult;
  }
  if (popCarrier === undefined) return arWithoutPopulationRate(ctx);
  return arWithPopulationRate(ctx, popCarrier);
}

// An affected or carrier person with a partner: the partner's genotype decides the child figures.
// Returns null when the population carrier rate can answer the question instead.
function arPartnerRisk(ctx: RiskContext): RiskResult | null {
  const { node, partners, partnerIds, popCarrier, penetrance } = ctx;
  const partner = partnerIds.length === 1 ? partners[0] : undefined;
  const entries = [entry(node.affected ? "Individual is affected" : "Individual is a carrier", 1, "posterior", "self")];
  if (partner && (partner.affected || partner.carrier)) {
    const risk = (node.affected ? 1 : 0.5) * (partner.affected ? 1 : 0.5);
    entries.push(...genotypeEntries({
      full: "Risk each child is affected with this partner",
      genotype: "Risk each child has two variant copies with this partner",
      disease: "Risk each child is affected",
    }, risk, penetrance, "child"));
    return { entries, basis: ["Assumes both partners have disease-causing variants in the same recessive gene."], confidence: "inferred" };
  }
  if (popCarrier === undefined || partnerIds.length > 1) {
    return { entries, basis: ["Partner genotype or a disease-specific population carrier frequency is needed to estimate risk to children."], confidence: "assumed" };
  }
  return null;
}

// Two recorded parents, neither of whom is an unknown: an affected parent passes the variant on with
// probability 1 and a known carrier with probability 1/2. Returns null when more evidence is not needed.
function arTwoParentRisk(ctx: RiskContext): RiskResult | null {
  const { parents, popCarrier, penetrance } = ctx;
  const transmission = parents.map((p) => p.affected ? 1 : p.carrier ? 0.5 : undefined);
  const [first, second] = transmission;
  if (first !== undefined && second !== undefined && parents.some((p) => p.affected)) {
    const carrierChance = first * (1 - second) + (1 - first) * second;
    const figures = arIndexFigures(ctx.node.figureStatus, first * second, carrierChance, penetrance, affectedChildEvidence(ctx));
    if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
    return {
      entries: figures.self,
      basis: ["Assumes both parents have disease-causing variants in the same recessive gene."],
      confidence: "inferred",
    };
  }
  if (popCarrier === undefined && transmission.filter((p) => p !== undefined).length === 1) {
    return assumedNoRisk("The other parent's genotype is unknown; there is insufficient evidence to estimate risk.");
  }
  return null;
}

// Without a population carrier rate, only two parents who are both carriers, or a full sibling who is affected, can give a figure.
function arWithoutPopulationRate(ctx: RiskContext): RiskResult {
  const { parents, siblings, edges, penetrance } = ctx;
  const fullAffectedSibling = parents.length === 2 && siblings.some((s) => s.affected && parents.every((p) => getParents(s.id, edges).includes(p.id)));
  if (parents.length === 2 && (parents.every((p) => p.carrier) || fullAffectedSibling)) {
    const figures = arIndexFigures(ctx.node.figureStatus, 0.25, 0.5, penetrance, affectedChildEvidence(ctx));
    if (figures === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
    return {
      entries: figures.self,
      basis: ["Assumes both parents are carriers of variants in the same recessive gene."],
      confidence: "inferred",
    };
  }
  return assumedNoRisk("A disease-specific carrier frequency or more family evidence is needed to estimate risk.");
}

function arWithPopulationRate(ctx: RiskContext, popCarrier: number): RiskResult {
  const basis: string[] = [];
  const mathSteps = [`Hardy-Weinberg Population Carrier Frequency (Pc) = ${pct(popCarrier)}`];
  if (ctx.node.affected) return arAffectedIndex(ctx, popCarrier, basis, mathSteps);
  if (ctx.node.carrier) return arCarrierIndex(ctx, popCarrier, basis, mathSteps);
  return arUnaffectedIndex(ctx, popCarrier, basis, mathSteps);
}

// Kinship coefficient φ between the focal person and their partner. 0 when there is no partner or they are unrelated.
function partnerKinship(ctx: RiskContext): number {
  const { node, edges, kinship } = ctx;
  const partnerId = getPartner(node.id, edges);
  return partnerId ? (kinship.get(node.id)?.get(partnerId) ?? 0) : 0;
}

// Chance that an untested partner passes one variant copy to a child. Unrelated (φ = 0): q, the allele frequency.
// A related partner shares the variant by descent with chance 2φ, and a shared copy is passed on half the time;
// otherwise the copy is random, with chance q. That gives φ + (1 − 2φ) × q.
function partnerTransmission(phi: number, popCarrier: number): number {
  return phi + (1 - 2 * phi) * alleleFrequency(popCarrier);
}

function relatedPartnerBasis(phi: number): string {
  return `Partner is related (kinship φ = ${(phi * 100).toFixed(2)}%). The partner's chance of passing a variant copy is approximated as φ + (1 − 2φ) × q, which assumes the variant is shared by descent with chance 2φ.`;
}

// The person is affected, so the genotype is taken as two variant copies. Children get the variant from them.
// The partner's carrier chance uses the partner's kinship (φ) with the person when they are related.
function arAffectedIndex(ctx: RiskContext, popCarrier: number, basis: string[], mathSteps: string[]): RiskResult {
  const phi = partnerKinship(ctx);
  const transmission = partnerTransmission(phi, popCarrier);
  const partnerNote = phi > 0 ? "related partner" : "partner pop. rate";
  const carrierNote = phi > 0 ? "related partner" : "partner population model";
  basis.push("Individual is affected — homozygous or compound heterozygous.");
  if (phi > 0) basis.push(relatedPartnerBasis(phi));
  mathSteps.push("Individual genotype: aa (affected)");
  mathSteps.push("P(child inherits variant from individual) = 1.0");
  mathSteps.push(`P(partner passes a variant copy) = ${pct(transmission)}`);
  mathSteps.push(`P(child affected) = 1.0 * P(partner passes a copy) = ${pct(transmission)}`);
  return {
    entries: [
      entry("Individual is affected", 1, "posterior", "self"),
      entry(`Risk each child is a carrier (${carrierNote})`, 1 - transmission, "transmission", "child"),
      ...genotypeEntries(childLabels(partnerNote), transmission, ctx.penetrance, "child"),
    ],
    basis, confidence: "strong", mathSteps,
  };
}

// The person is a known carrier. Each child's chance of being affected depends on the partner's carrier chance.
// For a related partner, that chance is approximated from their kinship (φ) and the population rate (Pc).
function arCarrierIndex(ctx: RiskContext, popCarrier: number, basis: string[], mathSteps: string[]): RiskResult {
  const { penetrance } = ctx;
  const phi = partnerKinship(ctx);
  const transmission = partnerTransmission(phi, popCarrier);
  const partnerNote = phi > 0 ? "related partner" : "partner pop. rate";
  basis.push("Individual is a confirmed carrier.");
  if (phi > 0) basis.push(relatedPartnerBasis(phi));
  mathSteps.push("Individual genotype: Aa (carrier)");
  mathSteps.push("P(child inherits variant from individual) = 0.5");
  const affectedRisk = 0.5 * transmission;
  mathSteps.push(`P(child affected) = 0.5 (individual transmits) * P(partner passes a copy) = ${pct(affectedRisk)}`);
  return {
    entries: [
      entry("Individual is a carrier", 1, "posterior", "self"),
      entry(`Risk each child is a carrier (${partnerNote})`, 0.5, "transmission", "child"),
      ...genotypeEntries(childLabels(partnerNote), affectedRisk, penetrance, "child"),
    ],
    basis, confidence: "strong", mathSteps,
  };
}
