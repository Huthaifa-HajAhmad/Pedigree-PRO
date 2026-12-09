// Penetrance is the chance that a person who carries a dominant variant shows the disease.
// The risk calculator uses these helpers when a penetrance value is set.

// Label for a figure that is the risk before the person's unaffected status is considered.
export const PRIOR_BEFORE_UNAFFECTED_LABEL = "Prior risk before considering their unaffected status";

// Chance that a person carries the variant once their unaffected status is taken into account.
// Bayes' rule: carriers who would still look unaffected, divided by everyone who looks unaffected.
// Requires prior < 1 or penetrance < 1; otherwise the division is 0 / 0.
export function carrierGivenUnaffected(prior: number, penetrance: number): number {
  const carriersLookingUnaffected = prior * (1 - penetrance);
  return carriersLookingUnaffected / (carriersLookingUnaffected + (1 - prior));
}

// Penetrance as a percentage for labels, such as "80%" or "33.3%".
export function penetrancePercent(penetrance: number): string {
  return `${Number((penetrance * 100).toFixed(1))}%`;
}

// Label for a posterior figure of an unaffected person, such as "Risk individual carries the variant, given unaffected".
// `given` says what the figure is conditioned on. With no penetrance value, full penetrance is assumed and the label says so.
export function conditionedLabel(what: string, penetrance: number | undefined, given = "given unaffected"): string {
  const penetranceText = penetrance === undefined ? "assumes full penetrance" : `penetrance ${penetrancePercent(penetrance)}`;
  return `${what}, ${given} (${penetranceText})`;
}

export type PenetranceInput =
  | { status: "unset" }
  | { status: "set"; value: number }
  | { status: "invalid" };

// Reads the penetrance box. Empty means not set. Otherwise the box holds a percentage from 1 to 100.
export function readPenetranceInput(text: string): PenetranceInput {
  if (text.trim() === "") return { status: "unset" };
  const percent = Number(text);
  if (!Number.isFinite(percent) || percent < 1 || percent > 100) return { status: "invalid" };
  return { status: "set", value: percent / 100 };
}
