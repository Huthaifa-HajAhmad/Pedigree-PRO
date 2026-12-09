import { getParents, getSiblings, RCalcEdge, RCalcNode } from "./risk-shared";

interface MotherFacts {
  grandfatherAffected: boolean;
  grandmotherCarrier: boolean;
  affectedMaternalBrothers: RCalcNode[];
  affectedUncles: RCalcNode[];
  affectedUncleThroughAnyParent: boolean;
}

// What the mother's own family shows about her carrier chance.
function motherFacts(mother: RCalcNode, siblings: RCalcNode[], edges: RCalcEdge[], byId: Map<string, RCalcNode>): MotherFacts {
  const motherParents = getParents(mother.id, edges).map(id => byId.get(id)).filter((p): p is RCalcNode => !!p);
  const motherSiblings = getSiblings(mother.id, edges).map(id => byId.get(id)).filter((s): s is RCalcNode => !!s);
  const maternalGrandmother = motherParents.find(gp => gp.type === "female");
  return {
    grandfatherAffected: motherParents.some(gp => gp.type === "male" && gp.affected),
    grandmotherCarrier: motherParents.some(gp => gp.type === "female" && gp.carrier && !gp.affected),
    // Affected sons of this mother (maternal half-brothers or full brothers)
    affectedMaternalBrothers: siblings.filter((sib) =>
      sib.type === "male" && sib.affected && getParents(sib.id, edges).includes(mother.id)),
    // Affected maternal uncles (brothers of the mother with the same mother)
    affectedUncles: motherSiblings.filter(s =>
      s.type === "male" && s.affected && maternalGrandmother && getParents(s.id, edges).includes(maternalGrandmother.id)),
    affectedUncleThroughAnyParent: motherSiblings.some(s => s.type === "male" && s.affected
      && getParents(mother.id, edges).some(id => byId.get(id)?.type === "female" && getParents(s.id, edges).includes(id))),
  };
}

// Writes the first matching reason into `basis` and its maths into `mathSteps`.
function recordMotherReason(facts: MotherFacts, basis: string[], mathSteps: string[]): void {
  if (facts.grandfatherAffected) {
    basis.push("Maternal grandfather is affected — mother is obligate carrier.");
    mathSteps.push("Mother carrier probability = 1.0 (obligate carrier from affected father)");
  } else if (facts.affectedMaternalBrothers.length > 0) {
    basis.push(`${facts.affectedMaternalBrothers.length} affected brother(s) — mother inferred as obligate carrier.`);
    mathSteps.push("Mother carrier probability = 1.0 (inferred obligate carrier from affected sons)");
  } else if (facts.grandmotherCarrier) {
    basis.push("Maternal grandmother is a carrier — mother has 50% carrier risk.");
    mathSteps.push("Mother carrier probability = 0.5 (inherited risk from carrier mother)");
  } else if (facts.affectedUncles.length > 0) {
    const uncle = facts.affectedUncles[0];
    if (uncle) {
      basis.push(`Maternal uncle (${uncle.label || uncle.id}) is affected — mother has 50% carrier risk.`);
      mathSteps.push("Mother carrier probability = 0.5 (inherited risk from carrier grandmother)");
    }
  }
}

// Chance that the mother carries the variant, from her own family. Pushes the reason into `basis`.
export function xlrMotherCarrierProbability(
  mother: RCalcNode | undefined,
  siblings: RCalcNode[],
  edges: RCalcEdge[],
  byId: Map<string, RCalcNode>,
  basis: string[],
  mathSteps: string[],
): number {
  if (!mother) return 0;
  const facts = motherFacts(mother, siblings, edges, byId);
  recordMotherReason(facts, basis, mathSteps);
  if (mother.carrier || facts.grandfatherAffected || facts.affectedMaternalBrothers.length > 0) return 1.0;
  return facts.grandmotherCarrier || facts.affectedUncleThroughAnyParent ? 0.5 : 0;
}
