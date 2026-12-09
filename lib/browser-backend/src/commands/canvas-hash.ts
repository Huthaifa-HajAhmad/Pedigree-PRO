import { computeHash } from "@workspace/crypto";

/** Deterministic JSON serialisation with recursively sorted object keys. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

/**
 * Every hash a `canvas_hash` field may legitimately carry for this canvas.
 *
 * Pedigree PRO signs `computeHash(JSON.stringify(canvas))` at save time, so the
 * recorded hash depends on the key order produced by the saving runtime. The
 * canonical (sorted-key) form is accepted as well so a re-serialised export still
 * validates. A claimant hash that matches neither proves the payload and hash
 * disagree, which is how tampering is detected.
 */
export function canvasHashCandidates(canvas: unknown): string[] {
  const candidates = new Set<string>();
  candidates.add(computeHash(canonicalJson(canvas)));
  try {
    candidates.add(computeHash(JSON.stringify(canvas)));
  } catch {
    // Cyclic structures cannot be round-tripped; canonical form still applies.
  }
  return [...candidates];
}
