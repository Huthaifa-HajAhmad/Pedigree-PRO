import type { Individual } from "./import-types";

// ---------------------------------------------------------------------------
// Text helpers shared by the import parsers
// ---------------------------------------------------------------------------

/** Cleans up raw file text: removes byte-order marks, null bytes and control characters, and uses "\n" line endings. */
export function sanitizeContent(raw: string): string {
  let content = raw;
  // Strip UTF-8 BOM
  if (content.charCodeAt(0) === 0xFEFF) content = content.slice(1);
  // Strip UTF-16LE/BE BOM markers that may appear as strings
  if (content.startsWith("￾")) content = content.slice(1);
  // Strip null bytes
  content = content.replace(/\0/g, "");
  // Normalize line endings
  content = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Strip C1 control characters (U+0080-U+009F) except NBSP (U+00A0)
  content = content.replace(/[\u0080-\u009F]/g, (ch) => {
    const cp = ch.charCodeAt(0);
    return cp === 0x00A0 ? ch : "";
  });
  return content;
}

/** Reads an affection code. 0 means unaffected; 1 to 9 means affected with that level. */
export function parseAffectionLevel(code: string): { affected: boolean; level: number } {
  const n = parseInt(code, 10);
  if (isNaN(n) || n === 0) return { affected: false, level: 0 };
  return { affected: true, level: n };
}

/** Lowercases a column title and removes spaces, underscores and dashes, so "Family_ID" matches "familyid". */
export function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[\s_-]/g, "");
}

/** The index of the first header that matches any candidate name, or -1 when none match. */
export function resolveColumn(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const c of candidates) {
    const idx = normalized.indexOf(normalizeHeader(c));
    if (idx !== -1) return idx;
  }
  return -1;
}

/** Splits one line on a delimiter. Quote characters are dropped, and delimiters inside quotes are kept. */
export function parseCSVLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "", inQuotes = false;
  for (const ch of line) {
    if (ch === '"') { inQuotes = !inQuotes; continue; }
    if (ch === delimiter && !inQuotes) { result.push(current.trim()); current = ""; continue; }
    current += ch;
  }
  result.push(current.trim());
  return result;
}

/** The value in a column, or `fallback` when the column is missing (-1) or the row is too short. */
export function cellOf(row: string[], col: number, fallback: string): string {
  return col !== -1 ? (row[col] ?? fallback) : fallback;
}

/** True for the codes that mean "no parent or value recorded": "0", "." and "NA". */
export function isMissingCode(value: string): boolean {
  return value === "0" || value === "." || value.toLowerCase() === "na";
}

/** Reads a sex code: 1, m or male is male; 2, f or female is female; anything else is unknown. */
export function sexFromCode(code: string): Individual["sex"] {
  const lowered = code.toLowerCase();
  if (lowered === "1" || lowered === "m" || lowered === "male") return "male";
  if (lowered === "2" || lowered === "f" || lowered === "female") return "female";
  return "unknown";
}
