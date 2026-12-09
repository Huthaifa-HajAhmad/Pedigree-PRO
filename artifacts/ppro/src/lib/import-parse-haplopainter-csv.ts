import { buildParseResult } from "./import-canvas-data";
import { isMissingCode, parseCSVLine, sanitizeContent, sexFromCode } from "./import-text";
import type { ExtendedIndividual, ImportLayoutOptions, ParseResult } from "./import-types";

// ---------------------------------------------------------------------------
// HaploPainter CSV / UTF-8 parser (G1, G2, G3 fixes)
// ---------------------------------------------------------------------------

const HEADER_KEYWORDS = ["family", "person", "gender", "father", "mother", "affection"];
// Only the first problems are reported, so a badly broken file does not flood the warnings.
const MAX_ERRORS = 20;

/** One data row, with the cells we use. Values are trimmed. */
interface RawRecord {
  famId: string;
  rawId: string;
  father: string;
  mother: string;
  sexCode: string;
  phenoCode: string;
  deceasedRaw: string;
  sabRaw: string;
  probandRaw: string;
  adoptedRaw: string;
  twinRaw: string;
  consangRaw: string;
  innerText: string;
  sideText: string;
  belowTexts: string[];
}

/** True for yes-like values: 1, y, yes or true. */
function isTrueValue(val: string): boolean {
  return /^(?:1|[yY](?:es)?|true)$/i.test(val);
}

/** True for a flag column that is set either with a yes-like value or with its own word (for example "sab"). */
function isFlagSet(raw: string, word: string): boolean {
  return isTrueValue(raw) || raw.toLowerCase() === word;
}

/** True for lines that are comments: they start with "#", "!" or "/". */
function isCommentLine(trimmed: string): boolean {
  return trimmed.startsWith("#") || trimmed.startsWith("!") || trimmed.startsWith("/");
}

/** How many of the header keywords appear in a line's cells. */
function headerKeywordCount(line: string): number {
  const parts = line.split(/[\t,;|]/).map(c => c.trim().toLowerCase().replace(/[\s_-]/g, ""));
  return HEADER_KEYWORDS.filter(h => parts.some(lh => lh.includes(h))).length;
}

/**
 * Drops blank and comment lines. Keeps a header line (a line with at least three of the
 * header keywords) and records its index. A leading "*" marks the header line.
 */
function preFilterLines(content: string): { lines: string[]; headerLineIdx: number } {
  let headerLineIdx = -1;
  const preFiltered: string[] = [];
  for (const rawLine of sanitizeContent(content).split("\n")) {
    const t = rawLine.trim();
    if (!t || isCommentLine(t)) continue;
    const cleanedLine = t.startsWith("*") ? t.slice(1) : t;
    if (headerLineIdx === -1 && headerKeywordCount(cleanedLine) >= 3 && (t.startsWith("*") || preFiltered.length === 0)) {
      headerLineIdx = preFiltered.length;
      preFiltered.push(cleanedLine);
      continue;
    }
    preFiltered.push(t);
  }
  return { lines: preFiltered, headerLineIdx };
}

/** Splits a row on tabs, then semicolons, then commas. The first split that gives six or more columns wins. */
function splitRow(line: string): string[] {
  let cols = parseCSVLine(line, "\t");
  if (cols.length < 6) {
    cols = parseCSVLine(line, ";");
    if (cols.length < 6) cols = parseCSVLine(line, ",");
  }
  return cols;
}

/** The reason a row must be skipped, or null when its id, sex and affection codes are valid. */
function haploRowProblem(rawId: string, sexCode: string, phenoCode: string, lineNum: number): string | null {
  if (!/^.{1,}$/.test(rawId)) return `Line ${lineNum}: invalid PERSON id — skipped`;
  if (!/^(?:[012xmfXMF]|male|female|unknown)$/i.test(sexCode)) return `Line ${lineNum}: invalid GENDER "${sexCode}" — skipped`;
  if (!/^(?:-?[0-9]+|[xX]|affected|unaffected|unknown)$/i.test(phenoCode)) return `Line ${lineNum}: invalid AFFECTION "${phenoCode}" — skipped`;
  return null;
}

function toRawRecord(cols: string[], rawId: string, sexCode: string, phenoCode: string): RawRecord {
  const cell = (i: number) => (cols[i] ?? "").trim();
  return {
    famId: cell(0),
    rawId,
    father: cell(2),
    mother: cell(3),
    sexCode,
    phenoCode,
    deceasedRaw: cell(6),
    sabRaw: cell(7),
    probandRaw: cell(8),
    adoptedRaw: cell(9),
    twinRaw: cell(10),
    consangRaw: cell(11),
    innerText: cell(12),
    sideText: cell(13),
    belowTexts: cols.slice(14, 19).map((c) => (c ?? "").trim()).filter(Boolean),
  };
}

/** Reads the data rows. Rows with a bad id, sex or affection code, or a repeated id, are skipped and reported. */
function readRawRecords(lines: string[], headerLineIdx: number, warnings: string[], seenIds: Set<string>): RawRecord[] {
  const rawRecords: RawRecord[] = [];
  let errorCount = 0;
  const reportError = (message: string) => {
    if (errorCount < MAX_ERRORS) {
      warnings.push(message);
      errorCount++;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || i === headerLineIdx) continue;

    const cols = splitRow(line);
    if (cols.length < 6) {
      reportError(`Line ${i + 1}: expected ≥6 columns, got ${cols.length} — skipped`);
      continue;
    }

    const rawId = (cols[1] ?? "").trim();
    const sexCode = (cols[4] ?? "").trim();
    const phenoCode = (cols[5] ?? "").trim();
    const problem = haploRowProblem(rawId, sexCode, phenoCode, i + 1);
    if (problem) {
      reportError(problem);
      continue;
    }
    if (seenIds.has(rawId)) {
      reportError(`Duplicate individual ID "${rawId}" at line ${i + 1}: skipped`);
      continue;
    }
    seenIds.add(rawId);
    rawRecords.push(toRawRecord(cols, rawId, sexCode, phenoCode));
  }
  return rawRecords;
}

/** Affected level. With the HaploPainter convention the code is the level (above 0). Otherwise "2" or "affected" means affected. */
function affectionOf(phenoCode: string, usesHaploConvention: boolean): { affected: boolean; affectedLevel: number } {
  if (usesHaploConvention) {
    const n = parseInt(phenoCode, 10);
    const affected = !isNaN(n) && n > 0;
    return { affected, affectedLevel: affected ? n : 0 };
  }
  const affected = phenoCode === "2" || phenoCode.toLowerCase() === "affected";
  return { affected, affectedLevel: affected ? 2 : 0 };
}

/** A twin code such as "m-T1" (monozygotic) or "d_T1" (dizygotic). Other values are not twins. */
function parseTwin(raw: string): { twinGroup: string | null; twinType: "m" | "d" | null } {
  const m = raw && raw !== "0" && raw !== "." ? raw.match(/^([mdMD])[-_]?(.+)$/) : null;
  if (!m) return { twinGroup: null, twinType: null };
  return { twinGroup: m[2]!, twinType: m[1]!.toLowerCase() as "m" | "d" };
}

/** The consanguinity group, when the row has one. Empty and missing codes mean no group. */
function consanguinityGroupOf(raw: string): string | null {
  return raw && !isMissingCode(raw) ? raw : null;
}

/** The free-text notes shown for a person: inner and side text, extra labels, and adopted or SAB markers. */
function notesOf(record: RawRecord, isAdopted: boolean, isSab: boolean): string {
  const notesParts: string[] = [];
  if (record.innerText) notesParts.push(`Inner: ${record.innerText.slice(0, 3)}`);
  if (record.sideText) notesParts.push(`Side: ${record.sideText}`);
  if (record.belowTexts.length) notesParts.push(...record.belowTexts);
  if (isAdopted) notesParts.push("(adopted)");
  if (isSab) notesParts.push("(SAB)");
  return notesParts.join("\n");
}

/** Turns one checked row into a person. */
function toIndividual(record: RawRecord, usesHaploConvention: boolean): ExtendedIndividual {
  const sex = sexFromCode(record.sexCode);
  const { affected, affectedLevel } = affectionOf(record.phenoCode, usesHaploConvention);
  const isSab = isFlagSet(record.sabRaw, "sab");
  const isAdopted = isFlagSet(record.adoptedRaw, "adopted");

  return {
    rawId: record.rawId,
    familyId: record.famId || "FAM001",
    fatherId: isMissingCode(record.father) ? null : record.father,
    motherId: isMissingCode(record.mother) ? null : record.mother,
    sex,
    affected,
    affectedLevel,
    type: isSab ? "sab" : sex,
    name: record.rawId,
    age: "",
    deceased: isFlagSet(record.deceasedRaw, "deceased"),
    proband: isFlagSet(record.probandRaw, "proband"),
    adopted: isAdopted,
    notes: notesOf(record, isAdopted, isSab),
    ...parseTwin(record.twinRaw),
    consanguinityGroup: consanguinityGroupOf(record.consangRaw),
  };
}

/** Warns about each parent that is named in a row but is not in the file. */
function warnMissingParents(rawRecords: RawRecord[], seenIds: Set<string>, warnings: string[]): void {
  for (const record of rawRecords) {
    const parents = [
      { role: "father", id: record.father },
      { role: "mother", id: record.mother },
    ];
    for (const { role, id } of parents) {
      if (id && !isMissingCode(id) && !seenIds.has(id)) {
        warnings.push(`Individual "${record.rawId}" references ${role} "${id}" but this ${role} is not defined in the file.`);
      }
    }
  }
}

export function parseHaploPainterCSV(content: string, filename: string, layoutOptions?: ImportLayoutOptions): ParseResult {
  const warnings: string[] = [];
  const seenIds = new Set<string>();
  const { lines, headerLineIdx } = preFilterLines(content);
  const rawRecords = readRawRecords(lines, headerLineIdx, warnings, seenIds);

  // HaploPainter codes affection levels 0 to 9. A code of 3 or more means the file uses that convention.
  const usesHaploConvention = rawRecords.some((r) => {
    const n = parseInt(r.phenoCode, 10);
    return !isNaN(n) && n >= 3;
  });
  const individuals = rawRecords.map((record) => toIndividual(record, usesHaploConvention));
  const familyIds = new Set(individuals.map((ind) => ind.familyId));

  warnMissingParents(rawRecords, seenIds, warnings);
  if (individuals.length === 0) {
    warnings.push("No valid individuals found in HaploPainter CSV file.");
  }
  return buildParseResult(individuals, familyIds, filename, warnings, layoutOptions);
}
