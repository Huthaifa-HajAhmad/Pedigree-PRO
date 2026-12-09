// The risk calculator settings for one pedigree. They are saved in the canvas as `settings.risk`, so the panel,
// the PDF report, shares and other devices all use the same values. A change to them is a real clinical change,
// so it changes the canvas hash like any other edit.

export interface RiskSettings {
  carrierFrequency?: number; // a fraction, such as 0.02 for 1 in 50. Above 0 and at most 1.
  penetrance?: number;       // a fraction, such as 0.8 for 80%. Above 0 and at most 1.
}

function isFraction(value: unknown): value is number {
  return typeof value === "number" && value > 0 && value <= 1;
}

// Checks a `risk` block read from a saved canvas. Each value is kept only when it is a number above 0 and at most 1.
// Returns nothing when neither value is valid, so the canvas gets no `risk` key.
export function parseRiskSettings(raw: unknown): RiskSettings | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { carrierFrequency, penetrance } = raw as Record<string, unknown>;
  const out: RiskSettings = {};
  if (isFraction(carrierFrequency)) out.carrierFrequency = carrierFrequency;
  if (isFraction(penetrance)) out.penetrance = penetrance;
  return out.carrierFrequency === undefined && out.penetrance === undefined ? undefined : out;
}

// Returns the canvas settings with the new risk values in place. When both values are unset, the `risk` key is
// left out, so a canvas that never used these settings keeps the same saved text and hash. Returns nothing when
// no settings are left at all.
export function withRiskSettings<S extends { risk?: RiskSettings }>(settings: S | undefined, risk: RiskSettings): S | undefined {
  const next = { ...(settings ?? {}) } as S;
  delete next.risk;
  if (risk.carrierFrequency !== undefined || risk.penetrance !== undefined) next.risk = risk;
  return Object.keys(next).length > 0 ? next : undefined;
}
