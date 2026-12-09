type FieldKind = "number" | "string" | "boolean";

/**
 * Every `CanvasConfig` field the canvas can persist, with the type it must have.
 *
 * Import used to whitelist eleven of them, silently discarding the rest (twin
 * spacing, genotype styling, grid style, sibship drop height, …). A round-trip
 * through "Export → Import" therefore came back with a different layout.
 */
const CANVAS_CONFIG_FIELDS: Record<string, FieldKind> = {
  nodeSize: "number",
  nodeGap: "number",
  genGrid: "number",
  edgeWidthNormal: "number",
  edgeWidthSelected: "number",
  edgeDropOffset: "number",
  carrierDotRadius: "number",
  annFontSize: "number",
  annDefaultPos: "string",
  edgeColor: "string",
  nodeStrokeColor: "string",
  annFontFamily: "string",
  annBold: "boolean",
  annUppercase: "boolean",
  gridOpacity: "number",
  genotypeMutantColor: "string",
  genotypeWildtypeColor: "string",
  genotypeSeparatorColor: "string",
  showGenotypes: "boolean",
  genotypeFontSize: "number",
  genotypeOffset: "number",
  toolbarHeight: "number",
  gridStyle: "string",
  autoLabelFontSize: "number",
  autoLabelColor: "string",
  devMode: "boolean",
  autoFitLayout: "boolean",
  showAge: "boolean",
  ageFontSize: "number",
  showRelationshipLabels: "boolean",
  sibshipDropHeight: "number",
  twinGapMono: "number",
  twinGapDizygotic: "number",
  coupleSpacing: "number",
  hSpacing: "number",
  crossingMinimizationSweeps: "number",
  edgeArcRadius: "number",
  showEdgeBridges: "boolean",
};

/** Whether a value has the declared type. Numbers must also be finite. */
function hasKind(value: unknown, kind: FieldKind): boolean {
  if (kind === "number") return typeof value === "number" && Number.isFinite(value);
  return typeof value === kind;
}

/**
 * Copies only fields whose value already has the declared type.
 *
 * Imports are untrusted input, so a value of the wrong type is dropped rather
 * than coerced: `nodeGap: "wide"` must not become `NaN` halfway through layout.
 */
function pickTyped(
  source: unknown,
  fields: Record<string, FieldKind>
): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  if (!source || typeof source !== "object") return out;
  const record = source as Record<string, unknown>;
  for (const [key, kind] of Object.entries(fields)) {
    const value = record[key];
    if (hasKind(value, kind)) out[key] = value as number | string | boolean;
  }
  return out;
}

// Keeps the risk calculator settings only when each value is a number above 0 and at most 1. The app's loader
// applies the same rule (parseRiskSettings in artifacts/ppro/src/lib/risk-settings-canvas.ts), so both builds agree.
function sanitizeRisk(raw: any): Record<string, number> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, number> = {};
  for (const key of ["carrierFrequency", "penetrance"] as const) {
    const value = raw[key];
    if (typeof value === "number" && value > 0 && value <= 1) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeSettings(raw: any): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const out: Record<string, unknown> = {};
  if (typeof raw.themeId === "string") out.themeId = raw.themeId;
  if (raw.config && typeof raw.config === "object") {
    out.config = pickTyped(raw.config, CANVAS_CONFIG_FIELDS);
  }
  const risk = sanitizeRisk(raw.risk);
  if (risk) out.risk = risk;
  return out;
}
