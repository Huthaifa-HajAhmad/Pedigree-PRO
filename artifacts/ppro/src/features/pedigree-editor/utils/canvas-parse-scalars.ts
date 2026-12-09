/** Keeps a saved value as text. A field that was not saved stays absent. */
export function optionalString(value: unknown): string | undefined {
  return value !== undefined ? String(value) : undefined;
}

/** Keeps a saved value as a true/false flag. A field that was not saved stays absent. */
export function optionalBoolean(value: unknown): boolean | undefined {
  return value !== undefined ? Boolean(value) : undefined;
}

/** Keeps a saved value only when it is already a number. */
export function numberIfNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

/** Reads a coordinate. When the saved value is not a finite number, the fallback is used. */
export function coordinate(raw: unknown, fallback: number): number {
  const value = Number(raw ?? 0);
  return isFinite(value) ? value : fallback;
}
