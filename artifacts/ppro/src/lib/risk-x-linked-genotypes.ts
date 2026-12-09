import { conditionedLabel } from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";
import { conditionOnUnaffectedPair, entry, genotypeEntries, GenotypeLabels, RiskEntry } from "./risk-shared";

export const SON_AFFECTED: GenotypeLabels = {
  full: "Risk each son is affected",
  genotype: "Risk each son inherits the variant",
  disease: "Risk each son is affected",
};

export const MALE_AFFECTED: GenotypeLabels = {
  full: "Risk individual is affected",
  genotype: "Risk individual inherits the variant",
  disease: "Risk individual is affected",
};

export const UNKNOWN_SEX_AFFECTED: GenotypeLabels = {
  full: "Risk child is affected",
  genotype: "Risk child has the affected genotype",
  disease: "Risk child is affected",
};

// One possible genotype for the focal person, with the chance of the affected genotype and, for a woman, of the carrier genotype.
export interface OwnGenotype {
  labels: GenotypeLabels;
  affected: number;
  carrierLabel?: string;
  carrier: number;
}

// The focal person's own figures for one genotype. Recorded unaffected: both chances are conditioned on that record.
// Not examined: the plain chances are used. Returns null when the unaffected record cannot be true.
export function ownGenotypeEntries(status: PhenotypeStatus, g: OwnGenotype, penetrance: number | undefined): RiskEntry[] | null {
  if (status !== "unaffected") {
    const carrierEntries = g.carrierLabel ? [entry(g.carrierLabel, g.carrier, "transmission", "self")] : [];
    return [...genotypeEntries(g.labels, g.affected, penetrance, "self"), ...carrierEntries];
  }
  const post = conditionOnUnaffectedPair(g.affected, g.carrier, penetrance);
  if (post === null) return null;
  const carrierEntries = g.carrierLabel ? [entry(conditionedLabel(g.carrierLabel, penetrance), post.carrier, "posterior", "self")] : [];
  return [...carrierEntries, entry(conditionedLabel(g.labels.disease, penetrance), post.affected, "posterior", "self")];
}
