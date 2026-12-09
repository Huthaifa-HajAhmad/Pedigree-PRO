/** Formats a date string for display. Returns a dash when the string cannot be parsed. */
export function formatDateSafe(dateStr: string): string {
  try { return new Date(dateStr).toLocaleDateString(); } catch { return "—"; }
}
