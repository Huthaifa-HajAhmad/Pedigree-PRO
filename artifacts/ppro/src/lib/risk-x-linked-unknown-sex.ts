import { assumedNoRisk, diseaseEntries, entry, RiskResult, statusBasis, UNAFFECTED_CONFLICT } from "./risk-shared";
import type { PhenotypeStatus } from "./risk-phenotype";
import { ownGenotypeEntries, UNKNOWN_SEX_AFFECTED } from "./risk-x-linked-genotypes";

// A child of unknown sex who is recorded unaffected. `affected` and `carrier` are the chances of the affected and
// carrier genotypes before the record. The record removes the affected part that would show the disease.
function unknownSexUnaffected(
  affected: number,
  carrier: number,
  penetrance: number | undefined,
  basis: string[],
  mathSteps: string[],
  status: PhenotypeStatus,
): RiskResult {
  const entries = ownGenotypeEntries(status, {
    labels: UNKNOWN_SEX_AFFECTED, affected, carrierLabel: "Risk child is a carrier", carrier,
  }, penetrance);
  if (entries === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
  mathSteps.push("Given unaffected: each share is divided by 1 − affected × penetrance; the affected share keeps only the part without disease.");
  return { entries, basis: [...basis, ...statusBasis(status, penetrance)], confidence: "strong", mathSteps };
}

// Sex is unknown: the result is weighted 50% male and 50% female.
// The first case, and each case with a recorded unaffected status, is conditioned on that record.
export function xlrUnknownSex(
  motherCarrierProb: number,
  fatherIsAffected: boolean,
  basis: string[],
  mathSteps: string[],
  penetrance: number | undefined,
  status: PhenotypeStatus,
): RiskResult {
  basis.push("Sex of individual is unknown — result mathematically weighted (50% male, 50% female).");
  if (motherCarrierProb === 1.0 && fatherIsAffected) {
    mathSteps.push("P(child affected) = 0.5 (male) * 0.5 + 0.5 (female) * 0.5 = 0.5");
    const entries = ownGenotypeEntries(status, {
      labels: UNKNOWN_SEX_AFFECTED, affected: 0.5, carrierLabel: "Risk child is a carrier", carrier: 0.25,
    }, penetrance);
    if (entries === null) return assumedNoRisk(UNAFFECTED_CONFLICT);
    return { entries, basis: [...basis, ...statusBasis(status, penetrance)], confidence: "strong", mathSteps };
  }
  // The mother passes her variant on with half her carrier chance. A son and a daughter get it from her alike.
  const motherTransmits = motherCarrierProb / 2;
  if (motherCarrierProb === 1.0) {
    if (status === "unaffected") return unknownSexUnaffected(0.5 * motherTransmits, 0.5 * motherTransmits, penetrance, basis, mathSteps, status);
    mathSteps.push("P(child inherits the maternal variant) = 0.5.");
    mathSteps.push("P(child is an affected son) = 0.5 (male) * 0.5 = 0.25.");
    return {
      entries: [
        entry("Risk child inherits the maternal variant", 0.5, "transmission", "self"),
        ...diseaseEntries("Risk child is affected", 0.25, penetrance, "self"),
      ],
      basis, confidence: "strong", mathSteps,
    };
  }
  if (fatherIsAffected) {
    // A son can only get the variant from his mother. A daughter always gets her father's variant.
    if (status === "unaffected") return unknownSexUnaffected(motherTransmits, 0.5 * (1 - motherTransmits), penetrance, basis, mathSteps, status);
    mathSteps.push("P(child inherits the paternal variant) = 0.5, assuming a 50% chance of female sex.");
    return {
      entries: [
        entry("Risk child inherits the paternal variant (assuming 50% female)", 0.5, "transmission", "self"),
      ],
      basis, confidence: "strong", mathSteps,
    };
  }
  return assumedNoRisk("There is insufficient evidence to estimate X-linked risk.");
}
