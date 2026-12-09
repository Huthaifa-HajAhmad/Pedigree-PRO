import { childEvidencePosterior } from "./risk-recessive-posterior";
import { conditionedLabel } from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";
import {
  conditionOnUnaffectedPair,
  diseaseEntries,
  entry,
  genotypeEntries,
  getChildren,
  GenotypeLabels,
  RiskContext,
  RiskEntry,
  SELF_AFFECTED,
} from "./risk-shared";

// Labels for a child's affected-genotype figure. `partnerNote` says where the other parent's rate comes from.
export function childLabels(partnerNote: string): GenotypeLabels {
  return {
    full: `Risk each child is affected (${partnerNote})`,
    genotype: `Risk each child has two variant copies (${partnerNote})`,
    disease: "Risk each child is affected",
  };
}

// Number of affected children of a non-affected, non-carrier focal person. Each affected child needed a variant copy
// from this person, so it updates their genotype whether they are recorded unaffected or unexamined.
export function affectedChildEvidence(ctx: RiskContext): number {
  if (ctx.node.affected || ctx.node.carrier) return 0;
  return getChildren(ctx.node.id, ctx.edges).filter((id) => ctx.byId.get(id)?.affected).length;
}

function unexaminedChildPosteriorEntries(
  affected: number,
  carrier: number,
  penetrance: number | undefined,
  childEvidence: number,
): { self: RiskEntry[]; transmit: number } {
  const post = childEvidencePosterior({ affected, carrier }, penetrance, childEvidence, false) ?? { affected: 0, carrier: 1 };
  const affectedLabel = penetrance === undefined
    ? "Risk individual is affected (given an affected child)"
    : "Risk individual has two variant copies (given an affected child)";
  return {
    self: [
      entry("Risk individual is a carrier (given an affected child)", post.carrier, "posterior", "self"),
      entry(affectedLabel, post.affected, "posterior", "self"),
      ...diseaseEntries("Risk individual is affected (given an affected child)", post.affected, penetrance, "self"),
    ],
    transmit: post.affected + post.carrier / 2,
  };
}

// The figures for the focal person's own genotype, plus the chance they pass one variant copy to a child.
// `affected` is the chance of two variant copies and `carrier` the chance of exactly one, before any status is used.
// A person recorded as unaffected has the affected genotype conditioned away (see conditionOnUnaffectedPair).
// With affected children, their evidence is used for both recorded unaffected and unexamined people (see childEvidencePosterior).
// Returns null when a recorded unaffected status cannot be true.
export function arIndexFigures(
  status: PhenotypeStatus,
  affected: number,
  carrier: number,
  penetrance: number | undefined,
  childEvidence = 0,
): { self: RiskEntry[]; transmit: number } | null {
  if (status !== "unaffected") {
    if (childEvidence > 0) return unexaminedChildPosteriorEntries(affected, carrier, penetrance, childEvidence);
    return {
      self: [entry("Risk individual is a carrier", carrier, "transmission", "self"), ...genotypeEntries(SELF_AFFECTED, affected, penetrance, "self")],
      transmit: affected + carrier / 2,
    };
  }
  const given = childEvidence > 0 ? "given unaffected and an affected child" : "given unaffected";
  const post = childEvidence > 0
    ? childEvidencePosterior({ affected, carrier }, penetrance, childEvidence, true)
    : conditionOnUnaffectedPair(affected, carrier, penetrance);
  if (post === null) return null;
  return {
    self: [
      entry(`Risk individual is a carrier (${given})`, post.carrier, "posterior", "self"),
      entry(conditionedLabel("Risk individual has two variant copies", penetrance, given), post.affected, "posterior", "self"),
    ],
    transmit: post.affected + post.carrier / 2,
  };
}
