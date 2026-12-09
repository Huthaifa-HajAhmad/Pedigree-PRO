import { childEvidencePosterior } from "./risk-recessive-posterior";
import {
  getChildren,
  getParents,
  getSiblings,
  pct,
  RCalcEdge,
  RCalcNode,
} from "./risk-shared";

// What a parent passes on in an autosomal recessive family.
// `carrier` is the chance the parent has one variant copy. `affected` is the chance the parent has two copies.
// Two copies only happen in a recorded unaffected parent when penetrance is below 100%. Otherwise it is 0.
export interface ParentCarriage {
  carrier: number;
  affected: number;
}

// Used when the family history gives no evidence: the parent is left to the population carrier rate.
export const NO_CARRIAGE: ParentCarriage = { carrier: 0, affected: 0 };

// Allele frequency q from the population carrier rate Pc = 2q(1 − q). This uses the Hardy-Weinberg rule, which links
// allele frequency and carrier rate in a randomly mating population. Under that rule a carrier rate cannot go above
// 50%, so larger values are treated as 50%.
export function alleleFrequency(popCarrier: number): number {
  return (1 - Math.sqrt(Math.max(0, 1 - 2 * popCarrier))) / 2;
}

// The chances of one and two copies for a person recorded as unaffected, from their prior chances.
// Carriers never show the disease. Two copies are unaffected only with chance (1 − penetrance). Penetrance
// undefined means full penetrance. The denominator is the chance of being unaffected, which is never 0 here.
export function conditionedCarriage(prior: { affected: number; carrier: number }, penetrance: number | undefined): ParentCarriage {
  const p = penetrance ?? 1;
  const unaffected = 1 - prior.affected * p;
  return { carrier: prior.carrier / unaffected, affected: (prior.affected * (1 - p)) / unaffected };
}

// Parent with no family evidence, recorded as unaffected: the population rate, conditioned on being unaffected.
// Hardy-Weinberg gives two copies q² and one copy 2q(1 − q). Carrier = 2pq / (1 − q² × penetrance).
function unaffectedPopulationCarriage(popCarrier: number, penetrance: number | undefined, parentRole: string, basis: string[], mathSteps: string[]): ParentCarriage {
  const q = alleleFrequency(popCarrier);
  const carriage = conditionedCarriage({ affected: q * q, carrier: 2 * q * (1 - q) }, penetrance);
  basis.push(`${parentRole} is recorded unaffected with no family history, so the population carrier rate is conditioned on the unaffected status.`);
  mathSteps.push(`q = ${pct(q)} (from population carrier rate ${pct(popCarrier)})`);
  mathSteps.push(`P(${parentRole} carrier | unaffected) = 2pq / (1 − q² × penetrance) = ${pct(carriage.carrier)}`);
  if (carriage.affected > 0) mathSteps.push(`P(${parentRole} has two copies | unaffected) = ${pct(carriage.affected)}`);
  return carriage;
}

// A parent with an affected sibling. Without a stored status the figure is 2/3. A recorded unaffected parent is conditioned on that status.
function siblingCarriage(p: RCalcNode, parentRole: string, penetrance: number | undefined, basis: string[], mathSteps: string[]): ParentCarriage {
  if (p.figureStatus !== "unaffected") {
    basis.push(`${parentRole}'s sibling is affected — ${parentRole} has 2/3 carrier risk.`);
    mathSteps.push(`P(${parentRole} carrier) = 2/3 (inferred from affected uncle/aunt)`);
    return { carrier: 2 / 3, affected: 0 };
  }
  // Prior carrier 1/2 and two-copies 1/4 (both grandparents carriers).
  const carriage = conditionedCarriage({ affected: 1 / 4, carrier: 1 / 2 }, penetrance);
  basis.push(`${parentRole}'s sibling is affected — ${parentRole} has ${pct(carriage.carrier)}, given the recorded unaffected status carrier risk.`);
  mathSteps.push(`P(${parentRole} carrier | unaffected) = 1/2 ÷ (1 − 1/4 × penetrance) = ${pct(carriage.carrier)}`);
  return carriage;
}

// A parent whose own parent is a carrier passes one copy with chance 1/2, and has two copies with chance q/2
// (one copy from each side, with the second copy from the population at rate q). A recorded unaffected parent is
// conditioned on that record, with denominator 1 − (q/2) × penetrance. Full penetrance keeps the plain 1/2.
function carrierGrandparentCarriage(
  p: RCalcNode,
  parentRole: string,
  penetrance: number | undefined,
  popCarrier: number | undefined,
  basis: string[],
  mathSteps: string[],
): ParentCarriage {
  if (p.figureStatus !== "unaffected" || popCarrier === undefined) {
    basis.push(`${parentRole}'s parent is carrier — ${parentRole} has 50% carrier risk.`);
    mathSteps.push(`P(${parentRole} carrier) = 0.5 (inherited risk from carrier grandparent)`);
    return { carrier: 0.5, affected: 0 };
  }
  const carriage = conditionedCarriage({ affected: alleleFrequency(popCarrier) / 2, carrier: 0.5 }, penetrance);
  basis.push(`${parentRole}'s parent is carrier — ${parentRole} has ${pct(carriage.carrier)} carrier risk, given the recorded unaffected status.`);
  mathSteps.push(`P(${parentRole} carrier | unaffected) = 1/2 ÷ (1 − q/2 × penetrance) = ${pct(carriage.carrier)}`);
  if (carriage.affected > 0) mathSteps.push(`P(${parentRole} has two copies | unaffected) = ${pct(carriage.affected)}`);
  return carriage;
}

// A parent of an affected child must have passed a variant copy on. A recorded unaffected parent with penetrance below
// 100% is instead conditioned on that record and on their affected children, from the Hardy-Weinberg population prior
// (two copies q², carrier 2q(1 − q)). This uses the same function as the focal person's own figures (childEvidencePosterior),
// so the two cannot disagree. No record, full penetrance, or no population rate keeps the obligate carrier (carrier 1).
function affectedChildCarriage(
  p: RCalcNode,
  parentRole: string,
  penetrance: number | undefined,
  popCarrier: number | undefined,
  affectedChildren: number,
  basis: string[],
  mathSteps: string[],
): ParentCarriage {
  const conditioned = p.figureStatus === "unaffected" && popCarrier !== undefined && penetrance !== undefined && penetrance < 1;
  const q = popCarrier === undefined ? 0 : alleleFrequency(popCarrier);
  const post = conditioned
    ? childEvidencePosterior({ affected: q * q, carrier: 2 * q * (1 - q) }, penetrance, affectedChildren)
    : null;
  if (post === null) {
    basis.push(`${parentRole} has affected child — inferred as obligate carrier.`);
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (inferred from affected child)`);
    return { carrier: 1, affected: 0 };
  }
  basis.push(`${parentRole} is recorded unaffected and has affected child(ren) — the carrier chance is conditioned on that record.`);
  mathSteps.push(`P(${parentRole} carrier | unaffected, ${affectedChildren} affected child(ren)) = ${pct(post.carrier)}`);
  mathSteps.push(`P(${parentRole} has two copies | unaffected, ${affectedChildren} affected child(ren)) = ${pct(post.affected)}`);
  return { carrier: post.carrier, affected: post.affected };
}

// Chance that a parent carries the variant, from the family history. A known or obligate carrier gets a carrier chance of 1.
// Returns no evidence when the family history gives nothing, so the population carrier rate is used instead.
export function getARCarrierProbability(
  p: RCalcNode,
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
  parentRole: string,
  penetrance: number | undefined,
  popCarrier: number | undefined,
): ParentCarriage {
  if (p.affected || p.carrier) {
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (explicitly marked carrier/affected)`);
    return { carrier: 1, affected: 0 };
  }

  // Check if they have an affected child (obligate carrier)
  const children = getChildren(p.id, edges).map(id => byId.get(id)).filter((c): c is RCalcNode => !!c);
  const affectedChildren = children.filter(c => c.affected).length;
  if (affectedChildren > 0) {
    return affectedChildCarriage(p, parentRole, penetrance, popCarrier, affectedChildren, basis, mathSteps);
  }

  // Check grandparents
  const grandparents = getParents(p.id, edges).map(id => byId.get(id)).filter((g): g is RCalcNode => !!g);
  if (grandparents.some(g => g.affected)) {
    basis.push(`${parentRole}'s parent is affected — ${parentRole} is obligate carrier.`);
    mathSteps.push(`P(${parentRole} carrier) = 1.0 (obligate carrier from affected grandparent)`);
    return { carrier: 1, affected: 0 };
  }
  if (grandparents.some(g => g.carrier)) {
    return carrierGrandparentCarriage(p, parentRole, penetrance, popCarrier, basis, mathSteps);
  }

  // Check siblings (uncles/aunts)
  const siblings = getSiblings(p.id, edges).map(id => byId.get(id)).filter((s): s is RCalcNode => !!s);
  if (siblings.some(s => s.affected)) return siblingCarriage(p, parentRole, penetrance, basis, mathSteps);

  if (p.figureStatus === "unaffected" && popCarrier !== undefined) {
    return unaffectedPopulationCarriage(popCarrier, penetrance, parentRole, basis, mathSteps);
  }
  return NO_CARRIAGE;
}
