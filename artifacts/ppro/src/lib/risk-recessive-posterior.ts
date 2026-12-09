// Shared posterior for a recorded unaffected parent of affected children, in an autosomal recessive family.
// Both the focal person's own figures and the parent-of-affected-child rule use this one function, so they agree.

// Chances of the two genotypes that can pass a variant copy on: affected (two copies, aa) and carrier (one copy, Aa).
// The unaffected genotype (AA) cannot pass a variant, so it is left out.
export interface RecessiveGenotypes {
  affected: number;
  carrier: number;
}

// Posterior given that the person is recorded unaffected and has `children` affected children, each of whom
// inherited the variant from them (no new variant assumed).
// - Recorded unaffected: an aa person shows the disease with chance `penetrance`, so is unaffected with chance (1 − penetrance).
// - Each affected child: an aa person passes a variant copy with chance 1, and an Aa person with chance 1/2.
// Weights: aa × (1 − penetrance); Aa × (1/2)^children. Returns null when the record cannot be true.
export function childEvidencePosterior(
  prior: RecessiveGenotypes,
  penetrance: number | undefined,
  children: number,
): RecessiveGenotypes | null {
  const p = penetrance ?? 1;
  const oneCopy = prior.carrier * 0.5 ** children;
  const total = prior.affected * (1 - p) + oneCopy;
  if (total <= 0) return null;
  return { affected: (prior.affected * (1 - p)) / total, carrier: oneCopy / total };
}
