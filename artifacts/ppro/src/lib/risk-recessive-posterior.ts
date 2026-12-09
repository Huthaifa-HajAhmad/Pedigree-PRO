// Shared posterior for a parent of affected children in an autosomal recessive family.
// Both the focal person's own figures and the parent-of-affected-child rule use this one function, so they agree.

// Chances of the two genotypes that can pass a variant copy on: affected (two copies, aa) and carrier (one copy, Aa).
// The unaffected genotype (AA) cannot pass a variant, so it is left out.
export interface RecessiveGenotypes {
  affected: number;
  carrier: number;
}

// Posterior given that the person has `children` affected children, each of whom inherited the variant from them
// (no new variant assumed).
// - When `observedUnaffected` is true: an aa person is unaffected with chance (1 − penetrance).
// - When `observedUnaffected` is false (status unknown/unexamined): no unaffected observation applies, so the aa factor is 1.
// - Each affected child: an aa person passes a variant copy with chance 1, and an Aa person with chance 1/2.
// Returns null when the record cannot be true or the prior has zero weight.
export function childEvidencePosterior(
  prior: RecessiveGenotypes,
  penetrance: number | undefined,
  children: number,
  observedUnaffected = true,
): RecessiveGenotypes | null {
  const twoCopyFactor = observedUnaffected ? 1 - (penetrance ?? 1) : 1;
  const twoCopies = prior.affected * twoCopyFactor;
  const oneCopy = prior.carrier * 0.5 ** children;
  const total = twoCopies + oneCopy;
  if (total <= 0) return null;
  return { affected: twoCopies / total, carrier: oneCopy / total };
}
