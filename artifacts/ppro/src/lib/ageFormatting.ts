/**
 * Formats a node's age string for canvas and slide labels, appending "y" only
 * when the value is a bare number so qualified forms like "~45", "d. 64",
 * "40s", and "6m" are preserved as typed.
 */
export function formatAgeLabel(age?: string): string {
  const trimmed = age?.trim() ?? "";
  if (!trimmed) return "";
  return /^\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}y` : trimmed;
}
