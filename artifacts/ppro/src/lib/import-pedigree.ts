import { rejectedFile } from "./import-canvas-data";
import { parseCsv } from "./import-parse-csv";
import { parseHaploPainterCSV } from "./import-parse-haplopainter-csv";
import { parseHaploPainter } from "./import-parse-haplopainter-text";
import { parsePed } from "./import-parse-ped";
import { sanitizeContent } from "./import-text";
import type { ImportLayoutOptions, ParseResult } from "./import-types";

// ---------------------------------------------------------------------------
// Auto-detect and dispatch. This is the entry point for every import.
// ---------------------------------------------------------------------------

// Extensions that may hold HaploPainter CSV or a text format. These go through the content sniffing below.
const TEXT_EXTENSIONS = ["csv", "tsv", "txt", "hp", "utf8"];

/** Files that are clearly not pedigree data: native HaploPainter saves and web pages. Returns null for other files. */
function rejectNonPedigreeFile(sanitizedTrimmed: string, filename: string, ext: string): ParseResult | null {
  if (sanitizedTrimmed.startsWith("pst0") || (ext === "hp" && !sanitizedTrimmed.startsWith("Individual:"))) {
    return rejectedFile(
      filename,
      "This file appears to be a native HaploPainter save file (.hp). " +
      "Pedigree PRO cannot load native .hp workspace files directly. " +
      "Please open the file in HaploPainter, select 'File > Export' (or 'Save As') " +
      "and choose 'LINKAGE format (.ped)' or 'CSV format', then import that file here.",
    );
  }
  if (sanitizedTrimmed.startsWith("<")) {
    return rejectedFile(
      filename,
      "Invalid file format: The uploaded file appears to be an HTML document (such as a sign-in or web page) rather than a pedigree data file. " +
      "Please ensure you are uploading a valid pedigree file (.ped, .hp, or .csv).",
    );
  }
  return null;
}

/** The lines that hold data: no blank lines, no "#" comments, no "!" comments. */
function dataLines(sanitized: string): string[] {
  return sanitized.split("\n").filter((l) => {
    const t = l.trim();
    return t && !t.startsWith("#") && !t.startsWith("!");
  });
}

/** The first data line that is not a "*" header line. Falls back to the first data line. */
function firstDataLineOf(allNonCommentLines: string[]): string {
  return allNonCommentLines.find((l) => !l.trim().startsWith("*")) ?? allNonCommentLines[0] ?? "";
}

/** The first line in the file that is not a comment and not a "*" header. */
function firstNonCommentLine(sanitized: string): string {
  return sanitized.split("\n").find((l) => {
    const t = l.trim();
    return t && !t.startsWith("#") && !t.startsWith("*") && !t.startsWith("!");
  }) ?? "";
}

/** The first line in the file that is not a comment. A "*" header line counts as a line here. */
function firstLineWithoutComments(sanitized: string): string {
  return sanitized.split("\n").find((l) => {
    const t = l.trim();
    return t && !t.startsWith("#") && !t.startsWith("!");
  }) ?? "";
}

/** The delimiter that appears in a line: tab first, then semicolon, then comma. */
function delimiterIn(line: string): string | undefined {
  if (line.includes("\t")) return "\t";
  if (line.includes(";")) return ";";
  if (line.includes(",")) return ",";
  return undefined;
}

/** True when the first line looks like a column-title row rather than a person. */
function looksLikeHeaderRow(firstDataLine: string, delimiter: string): boolean {
  const colsFirst = firstDataLine.split(delimiter);
  const genderColFirst = colsFirst[4];
  return /^[012xmfXMF]{1}$/.test(genderColFirst?.trim() ?? "") === false &&
    colsFirst.length >= 6 &&
    colsFirst.some((c) => c && /^[a-zA-Z]{2,}/.test(c.trim()));
}

/**
 * The line that decides the format, and the delimiter to split it with.
 * A header line is skipped, so the first real data row is used.
 */
function peekDataLine(allNonCommentLines: string[], firstDataLine: string): { csvPeekLine: string; delimiter: string } {
  let csvPeekLine = firstDataLine;
  let delimiter = "\t";
  if (allNonCommentLines.length >= 2) {
    delimiter = delimiterIn(firstDataLine) ?? delimiter;
    if (looksLikeHeaderRow(firstDataLine, delimiter)) {
      const nextDataLine = allNonCommentLines.find((l) => {
        const idx = allNonCommentLines.indexOf(l);
        return idx > 0 && !l.trim().startsWith("*");
      });
      csvPeekLine = nextDataLine ?? allNonCommentLines[1] ?? "";
    }
  }
  delimiter = delimiterIn(csvPeekLine) ?? delimiter;
  return { csvPeekLine, delimiter };
}

/** True when the peek line has a gender code in column five, as HaploPainter CSV does. */
function looksLikeHaploCsv(csvPeekLine: string, delimiter: string): boolean {
  const peekCols = csvPeekLine.split(delimiter);
  const genderCol = peekCols[4];
  return peekCols.length >= 6 && genderCol !== undefined && /^[012xmfXMF]{1}$/.test(genderCol.trim());
}

/** True when a whitespace-separated line has PED-style sex and affection codes in columns five and six. */
function looksLikePedLine(firstDataLine: string): boolean {
  const cols = firstDataLine.trim().split(/\s+/);
  return cols.length >= 6 &&
    ["0", "1", "2"].includes(cols[4] ?? "") &&
    ["0", "1", "2", "-9"].includes(cols[5] ?? "");
}

/** True when the header line names at least three pedigree fields. */
function hasHaploHeader(rawFirstNonComment: string): boolean {
  const headerCols = (rawFirstNonComment.startsWith("*") ? rawFirstNonComment.slice(1) : rawFirstNonComment).split(/[\t,;|]/);
  const lowered = headerCols.map(c => c.trim().toLowerCase().replace(/[\s_-]/g, ""));
  const haploHeaderCandidates = ["id", "individ", "name", "sex", "father", "mother", "affected"];
  const headerMatchCount = haploHeaderCandidates.filter(h => lowered.some(lh => lh.includes(h))).length;
  return headerMatchCount >= 3;
}

/** Picks a parser for a text file (.csv, .tsv, .txt, .hp, .utf8) by looking at its first data lines. */
function parseTextFile(sanitized: string, filename: string, ext: string, layoutOptions: ImportLayoutOptions | undefined): ParseResult {
  const allNonCommentLines = dataLines(sanitized);
  const firstDataLine = firstDataLineOf(allNonCommentLines);
  const { csvPeekLine, delimiter } = peekDataLine(allNonCommentLines, firstDataLine);

  if (looksLikeHaploCsv(csvPeekLine, delimiter)) return parseHaploPainterCSV(sanitized, filename, layoutOptions);
  if (ext !== "csv" && looksLikePedLine(firstDataLine)) return parsePed(sanitized, filename, layoutOptions);
  if (firstNonCommentLine(sanitized).startsWith("Individual:")) return parseHaploPainter(sanitized, filename, layoutOptions);
  if (hasHaploHeader(firstLineWithoutComments(sanitized))) return parseHaploPainter(sanitized, filename, layoutOptions);
  return parseCsv(sanitized, filename, layoutOptions);
}

export function parseFile(content: string, filename: string, layoutOptions?: ImportLayoutOptions): ParseResult {
  const sanitized = sanitizeContent(content);
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";

  const rejected = rejectNonPedigreeFile(sanitized.trim(), filename, ext);
  if (rejected) return rejected;

  if (ext === "ped" || ext === "hap" || ext === "tfam") {
    return parsePed(sanitized, filename, layoutOptions);
  }
  if (TEXT_EXTENSIONS.includes(ext)) {
    return parseTextFile(sanitized, filename, ext, layoutOptions);
  }
  return parseCsv(sanitized, filename, layoutOptions);
}
