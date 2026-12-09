import { asText, copyBooleanFields, copyFiniteNumbers } from "./ppro-sanitize-fields";

const NODE_TEXT_FIELDS = [
  "id", "type", "label", "age", "dob", "condition", "notes", "insideText",
  "color", "color2", "colorQ1", "colorQ2", "colorQ3", "colorQ4",
  "genotype", "shading", "genotype2",
] as const;
const NODE_BOOLEAN_FIELDS = [
  "affected", "carrier", "deceased", "proband", "adopted", "pinned", "stillbirth",
] as const;
const NODE_NUMBER_FIELDS = ["affectedLevel", "x", "y"] as const;
// The only phenotype values the app records. Anything else is dropped, so the risk code falls back to the derived status.
const PHENOTYPE_STATUSES: readonly unknown[] = ["affected", "unaffected", "unknown"];
/**
 * Fields every node must carry for the renderer and layout engine to work.
 * Only injected when the payload omits them, which a canvas written by this app
 * never does — so a normal export round-trips byte-for-byte.
 */
const NODE_REQUIRED_DEFAULTS: Record<string, string | number | boolean> = {
  type: "unknown",
  label: "",
  age: "",
  x: 0,
  y: 0,
  affected: false,
  carrier: false,
  deceased: false,
  proband: false,
};

/**
 * Copies a node keeping only recognised fields, preserving key order and the
 * presence of optional fields.
 *
 * A node without a usable id is dropped: nothing can reference it, and keeping a
 * placeholder node used to inject phantom people into the imported pedigree.
 */
export function sanitizeNode(raw: any): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const id = asText(raw.id);
  if (!id) return null;

  // `id` is written first and again by the loop; the second write keeps the same value and position.
  const out: Record<string, unknown> = { id };
  for (const key of NODE_TEXT_FIELDS) {
    const text = asText(raw[key]);
    if (text !== undefined) out[key] = text;
  }
  copyBooleanFields(raw, out, NODE_BOOLEAN_FIELDS);
  if (PHENOTYPE_STATUSES.includes(raw.phenotypeStatus)) {
    out.phenotypeStatus = raw.phenotypeStatus;
  }
  copyFiniteNumbers(raw, out, NODE_NUMBER_FIELDS);
  if (Array.isArray(raw.additionalGenotypes)) {
    out.additionalGenotypes = (raw.additionalGenotypes as unknown[])
      .map(asText)
      .filter((value: string | undefined): value is string => value !== undefined)
      .slice(0, 64);
  }
  for (const [key, fallback] of Object.entries(NODE_REQUIRED_DEFAULTS)) {
    if (out[key] === undefined) out[key] = fallback;
  }
  return out;
}
