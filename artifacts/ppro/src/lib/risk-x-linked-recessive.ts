import type { PhenotypeStatus } from "./risk-phenotype";
import {
  assumedNoRisk,
  entry,
  genotypeEntries,
  GenotypeLabels,
  RCalcNode,
  RiskContext,
  RiskResult,
  SELF_AFFECTED,
  statusBasis,
  UNAFFECTED_CONFLICT,
} from "./risk-shared";
import { MALE_AFFECTED, ownGenotypeEntries, SON_AFFECTED } from "./risk-x-linked-genotypes";
import { xlrAffectedMother } from "./risk-x-linked-affected-mother";
import { xlrMotherCarrierProbability } from "./risk-x-linked-mother-carrier";
import { xlrUnknownSex } from "./risk-x-linked-unknown-sex";

// ─── X-linked recessive (XLR) ─────────────────────────────────────────────────

export function calcXLR(ctx: RiskContext): RiskResult {
  const { node, parents, siblings, edges, byId, penetrance } = ctx;
  const basis: string[] = [];
  const mathSteps: string[] = [];

  const mother = parents.find((p) => p.type === "female");
  const father = parents.find((p) => p.type === "male");
  const motherCarrierProb = xlrMotherCarrierProbability(mother, siblings, edges, byId, basis, mathSteps);
  const fatherIsAffected = father ? father.affected : false;

  const ownBranch = xlrOwnStatusBranch(node, penetrance, basis, mathSteps);
  if (ownBranch) return ownBranch;
  if (mother?.affected) return xlrAffectedMother(node, father, penetrance);
  return xlrBySex(node, motherCarrierProb, mother, fatherIsAffected, basis, mathSteps, penetrance);
}

// The focal person's own affected or carrier status decides the result before any family evidence is used.
function xlrOwnStatusBranch(
  node: RCalcNode,
  penetrance: number | undefined,
  basis: string[],
  mathSteps: string[],
): RiskResult | null {
  if (node.affected && node.type === "male") return xlrAffectedMale(basis, mathSteps);
  if (node.affected && node.type === "female") return assumedNoRisk("An affected woman's genotype is unknown; genetic evidence is needed to estimate transmission.");
  if (node.carrier && node.type === "female") return xlrCarrierDaughterOrSon(basis, mathSteps, penetrance);
  return null;
}

function xlrBySex(
  node: RCalcNode,
  motherCarrierProb: number,
  mother: RCalcNode | undefined,
  fatherIsAffected: boolean,
  basis: string[],
  mathSteps: string[],
  penetrance: number | undefined,
): RiskResult {
  if (node.type === "male") return xlrMale(motherCarrierProb, basis, mathSteps, penetrance, node.figureStatus);
  if (node.type === "female") return xlrFemale(motherCarrierProb, mother, fatherIsAffected, basis, mathSteps, penetrance, node.figureStatus);
  return xlrUnknownSex(motherCarrierProb, fatherIsAffected, basis, mathSteps, penetrance, node.figureStatus);
}

function xlrAffectedMale(basis: string[], mathSteps: string[]): RiskResult {
  basis.push("Affected male — hemizygous for X-linked variant.");
  mathSteps.push("Genotype: XaY (affected)");
  mathSteps.push("All daughters inherit the paternal variant; maternal status remains unknown.");
  mathSteps.push("Sons inherit the paternal Y chromosome.");
  return {
    entries: [
      entry("Individual is affected", 1, "posterior", "self"),
      entry("All daughters inherit the paternal variant", 1, "transmission", "child"),
      entry("Sons inherit the paternal X variant", 0, "transmission", "child"),
    ],
    basis, confidence: "strong", mathSteps,
  };
}

// A confirmed female carrier: each son has a 50% chance of being affected, each daughter a 50% chance of carrying.
function xlrCarrierDaughterOrSon(basis: string[], mathSteps: string[], penetrance: number | undefined): RiskResult {
  basis.push("Confirmed female carrier.");
  mathSteps.push("Genotype: XAXa (carrier)");
  mathSteps.push("P(son affected) = 0.5");
  mathSteps.push("P(daughter inherits the maternal variant) = 0.5");
  return {
    entries: [
      entry("Individual is a carrier", 1, "posterior", "self"),
      ...genotypeEntries(SON_AFFECTED, 0.5, penetrance, "child"),
      entry("Risk each daughter inherits the maternal variant", 0.5, "transmission", "child"),
    ],
    basis, confidence: "strong", mathSteps,
  };
}

function xlrMale(
  motherCarrierProb: number,
  basis: string[],
  mathSteps: string[],
  penetrance: number | undefined,
  status: PhenotypeStatus,
): RiskResult {
  if (motherCarrierProb === 1.0) {
    if (!basis.some((b) => b.includes("mother"))) {
      basis.push("Mother is a known/obligate carrier.");
    }
    basis.push(...statusBasis(status, penetrance));
    mathSteps.push("P(individual affected) = P(mother carrier) * 0.5 = 1.0 * 0.5 = 0.5");
    return maleResult(0.5, MALE_AFFECTED, penetrance, status, basis, mathSteps);
  }
  if (motherCarrierProb === 0.5) {
    basis.push(...statusBasis(status, penetrance));
    mathSteps.push("P(individual affected) = P(mother carrier) * 0.5 = 0.5 * 0.5 = 0.25");
    return maleResult(0.25, MALE_AFFECTED, penetrance, status, basis, mathSteps);
  }
  return assumedNoRisk("Mother's variant status is unknown; there is insufficient evidence to estimate risk.");
}

function maleResult(
  affected: number,
  labels: GenotypeLabels,
  penetrance: number | undefined,
  status: PhenotypeStatus,
  basis: string[],
  mathSteps: string[],
): RiskResult {
  const entries = ownGenotypeEntries(status, { labels, affected, carrier: 0 }, penetrance);
  if (entries === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  return { entries, basis, confidence: "strong", mathSteps };
}

function xlrFemale(
  motherCarrierProb: number,
  mother: RCalcNode | undefined,
  fatherIsAffected: boolean,
  basis: string[],
  mathSteps: string[],
  penetrance: number | undefined,
  status: PhenotypeStatus,
): RiskResult {
  if (fatherIsAffected) {
    if (mother?.carrier) {
      const entries = ownGenotypeEntries(status, {
        labels: SELF_AFFECTED, affected: 0.5, carrierLabel: "Risk individual is a carrier", carrier: 0.5,
      }, penetrance);
      if (entries === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
      return {
        entries,
        basis: ["Assumes the mother carries the same X-linked variant as the affected father.", ...statusBasis(status, penetrance)],
        confidence: "inferred",
      };
    }
    return {
      entries: [entry("Daughter inherits the paternal variant", 1, "transmission", "self")],
      basis: ["The mother's variant status is unknown; there is insufficient evidence to determine whether the daughter is affected or a carrier."],
      confidence: "inferred",
    };
  }
  if (motherCarrierProb > 0) {
    const transmission = motherCarrierProb * 0.5;
    return {
      entries: [entry("Risk individual inherits the maternal variant", transmission, "transmission", "self")],
      basis: ["The father's variant status is unknown; carrier and affected status cannot be determined.", ...statusBasis(status, penetrance)],
      confidence: "inferred",
    };
  }
  return assumedNoRisk("There is insufficient evidence to estimate X-linked risk.");
}
