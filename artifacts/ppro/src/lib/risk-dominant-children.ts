import { conditionedLabel } from "./risk-penetrance";
import type { PhenotypeStatus } from "./risk-phenotype";
import { entry, getChildren, getParents, pct, RiskContext, RiskEntry } from "./risk-shared";

// Autosomal dominant (AD): how an unaffected parent's affected children change their carrier chance.
// Both rules assume the child's variant was inherited. A "de novo" variant is one that arises new in the child,
// and these rules leave that case out (see the basis lines).

const COVERED_BASIS = "An affected child is used together with their other parent, who is recorded as affected. Assumes the child's variant was inherited, not new (no de novo variant).";

const UNCOVERED_BASIS = "An affected child whose other parent is not recorded as affected is not used here. The variant could come from that other parent, or arise new in the child, so this carrier chance may be too low when penetrance is below 100%.";

// Affected children, split by whether their other parent is recorded as affected.
// A "covered" child's variant must come from this person or that other parent. An "uncovered" child's could also be new.
function countAffectedChildren(ctx: RiskContext): { covered: number; uncovered: number } {
  let covered = 0;
  let uncovered = 0;
  for (const id of getChildren(ctx.node.id, ctx.edges)) {
    if (!ctx.byId.get(id)?.affected) continue;
    const otherParentAffected = getParents(id, ctx.edges).some((pid) => pid !== ctx.node.id && !!ctx.byId.get(pid)?.affected);
    if (otherParentAffected) covered++;
    else uncovered++;
  }
  return { covered, uncovered };
}

// Carrier chance given unaffected and `covered` affected children, each with an affected other parent. Each child multiplies the odds by 3/2:
// a child is 3/4 likely to inherit the variant when this parent carries it, and 1/2 likely when this parent does not.
export function carrierGivenAffectedChildren(carrierGivenUnaffected: number, covered: number): number {
  const weight = 1.5 ** covered;
  return (carrierGivenUnaffected * weight) / (1 - carrierGivenUnaffected + carrierGivenUnaffected * weight);
}

// Updates an unaffected parent's figures with their affected children. Figures are [prior, posterior] for a recorded unaffected status.
// Other statuses keep their figures, because a person who is not examined is not conditioned on their own status.
export function unaffectedFiguresWithChildren(
  status: PhenotypeStatus,
  figures: RiskEntry[],
  ctx: RiskContext,
  penetrance: number | undefined,
): { entries: RiskEntry[]; basis: string[]; mathSteps: string[] } {
  const { covered, uncovered } = countAffectedChildren(ctx);
  const basis: string[] = [];
  const mathSteps: string[] = [];
  let entries = figures;
  const [prior, unaffectedPosterior] = figures;
  if (status === "unaffected" && covered > 0 && prior && unaffectedPosterior) {
    const value = carrierGivenAffectedChildren(unaffectedPosterior.value, covered);
    const label = conditionedLabel("Risk individual carries the variant", penetrance, "given unaffected and an affected child");
    entries = [prior, entry(label, value, "posterior", "self")];
    basis.push(COVERED_BASIS);
    mathSteps.push(`P(carrier | unaffected, ${covered} affected child(ren)) = ${pct(value)}`);
  }
  if (status === "unaffected" && uncovered > 0 && penetrance !== undefined && penetrance < 1) basis.push(UNCOVERED_BASIS);
  return { entries, basis, mathSteps };
}
