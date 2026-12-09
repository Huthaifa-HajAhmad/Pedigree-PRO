/** Coerces a scalar to text, dropping objects/arrays that would stringify to junk. */
export function asText(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return undefined;
}

/**
 * Optional text field: `null` and absent both stay `null`.
 *
 * `String(null)` is the string `"null"`, which used to turn an explicitly empty
 * `canvas_hash` or `notes` in an export into that literal value on import.
 */
export function optionalText(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return String(value);
}

/** Copies each listed key whose value is a finite number. Missing, null and non-numeric values are skipped. */
export function copyFiniteNumbers(raw: any, out: Record<string, unknown>, keys: readonly string[]): void {
  for (const key of keys) {
    const value = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== null && Number.isFinite(value)) out[key] = value;
  }
}

/** Copies each listed key whose value is a boolean. */
export function copyBooleanFields(raw: any, out: Record<string, unknown>, keys: readonly string[]): void {
  for (const key of keys) {
    if (typeof raw[key] === "boolean") out[key] = raw[key];
  }
}
