import { childEvidencePosterior } from "./risk-recessive-posterior";
import { conditionedLabel } from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";
import {
  conditionOnUnaffectedPair,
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

// Number of affected children of a recorded unaffected person. Each one needs a variant copy from this person,
// so it is evidence about their genotype. Anyone without a stored unaffected status gets 0, so their figures stay the same.
export function affectedChildEvidence(ctx: RiskContext): number {
  if (ctx.node.figureStatus !== "unaffected") return 0;
  return getChildren(ctx.node.id, ctx.edges).filter((id) => ctx.byId.get(id)?.affected).length;
}

// The figures for the focal person's own genotype, plus the chance they pass one variant copy to a child.
// `affected` is the chance of two variant copies and `carrier` the chance of exactly one, before any status is used.
// A person recorded as unaffected has the affected genotype conditioned away (see conditionOnUnaffectedPair).
// With affected children, their evidence is used too (see childEvidencePosterior). A person who is not examined
// keeps the plain chances. Returns null when a recorded unaffected status cannot be true.
export function arIndexFigures(
  status: PhenotypeStatus,
  affected: number,
  carrier: number,
  penetrance: number | undefined,
  childEvidence = 0,
): { self: RiskEntry[]; transmit: number } | null {
  if (status !== "unaffected") {
    return {
      self: [entry("Risk individual is a carrier", carrier, "transmission", "self"), ...genotypeEntries(SELF_AFFECTED, affected, penetrance, "self")],
      transmit: affected + carrier / 2,
    };
  }
  const given = childEvidence > 0 ? "given unaffected and an affected child" : "given unaffected";
  const post = childEvidence > 0
    ? childEvidencePosterior({ affected, carrier }, penetrance, childEvidence)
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
