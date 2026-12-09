import { buildParseResult } from "./import-canvas-data";
import { isMissingCode, parseAffectionLevel, resolveColumn, sanitizeContent, sexFromCode } from "./import-text";
import type { Individual, ImportLayoutOptions, ParseResult } from "./import-types";

// ---------------------------------------------------------------------------
// HaploPainter text format parser
// ---------------------------------------------------------------------------

const HEADER_CANDIDATES = ["id", "individ", "name", "sex", "gender", "father", "mother", "affected", "phenotype", "status"];

// Alternative key names for each field in an "Individual:" record. The first key present wins.
const ID_KEYS = ["id", "individ", "individualid", "indiv", "pid", "pedid"];
const NAME_KEYS = ["name", "label", "fullname", "prename"];
const SEX_KEYS = ["sex", "gender"];
const FATHER_KEYS = ["father", "fatherid", "paternalid", "dad", "fa", "fid", "pat"];
const MOTHER_KEYS = ["mother", "motherid", "maternalid", "mom", "mo", "mid", "mat"];
const AFFECTION_KEYS = ["affected", "phenotype", "status"];

/** The output lists that a parse mode writes into. */
interface ParseAccumulator {
  warnings: string[];
  individuals: Individual[];
  familyIds: Set<string>;
  seenIds: Set<string>;
}

/** Reads one "Individual: key=value, ..." line. Returns null for any other line. */
function parseHaploPainterLine(line: string): Record<string, string> | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) return null;
  if (!trimmed.startsWith("Individual:")) return null;

  const record: Record<string, string> = {};
  for (const pair of trimmed.slice("Individual:".length).split(",")) {
    const [k, v] = pair.split("=");
    if (k && v) record[k.trim().toLowerCase()] = v.trim();
  }
  return record;
}

/** The value of the first key that is present in the record, or `fallback` when none is. */
function firstValue(record: Record<string, string>, keys: string[], fallback: string): string {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined) return value;
  }
  return fallback;
}

/** Looks for the "Individual:" marker or a header row. Returns which format the file uses. */
function scanForFormat(lines: string[]): { explicitMode: boolean; headerLineIdx: number } {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    if (t.startsWith("Individual:")) return { explicitMode: true, headerLineIdx: -1 };
    const loweredHeaders = t.split(/[\t,;|]/).map(c => c.trim().toLowerCase().replace(/[\s_-]/g, ""));
    const matchCount = HEADER_CANDIDATES.filter(h => loweredHeaders.some(lh => lh.includes(h))).length;
    if (matchCount >= 3) return { explicitMode: false, headerLineIdx: i };
  }
  return { explicitMode: false, headerLineIdx: -1 };
}

/** Reads every "Individual:" record. Each one is a person with explicit fields. */
function collectExplicitRecords(lines: string[], acc: ParseAccumulator): void {
  for (const line of lines) {
    const record = parseHaploPainterLine(line);
    if (!record) continue;
    const rawId = firstValue(record, ID_KEYS, "");
    if (!rawId || acc.seenIds.has(rawId)) {
      if (acc.seenIds.has(rawId)) acc.warnings.push(`Duplicate individual ID "${rawId}" — skipped`);
      continue;
    }
    acc.seenIds.add(rawId);
    acc.familyIds.add("FAM001");

    const name = firstValue(record, NAME_KEYS, rawId);
    const sex = sexFromCode(firstValue(record, SEX_KEYS, ""));
    const { affected, level: affectedLevel } = parseAffectionLevel(firstValue(record, AFFECTION_KEYS, "").toLowerCase());
    const father = firstValue(record, FATHER_KEYS, "0");
    const mother = firstValue(record, MOTHER_KEYS, "0");
    acc.individuals.push({
      rawId,
      familyId: "FAM001",
      fatherId: isMissingCode(father) ? null : father,
      motherId: isMissingCode(mother) ? null : mother,
      sex,
      affected,
      affectedLevel,
      name,
      age: "",
    });
  }
}

interface HeaderColumns {
  id: number;
  familyId: number;
  father: number;
  mother: number;
  sex: number;
  affected: number;
  name: number;
  age: number;
}

function resolveHeaderColumns(headers: string[]): HeaderColumns {
  return {
    id: resolveColumn(headers, ["id", "individual_id", "individualid", "person_id", "personid", "person", "ind_id", "individ", "indiv", "pid", "pedid", "pedno", "proband", "code", "sample", "sampid"]),
    familyId: resolveColumn(headers, ["family_id", "familyid", "fam_id", "famid", "family"]),
    father: resolveColumn(headers, ["father_id", "fatherid", "father", "paternal_id", "dad_id", "patid", "dad", "fa", "fid", "faid", "pat", "patid"]),
    mother: resolveColumn(headers, ["mother_id", "motherid", "mother", "maternal_id", "mom_id", "matid", "mom", "mo", "moid", "mid", "mat", "matid"]),
    sex: resolveColumn(headers, ["sex", "gender", "sex_code"]),
    affected: resolveColumn(headers, ["affected", "affection", "phenotype", "status", "disease"]),
    name: resolveColumn(headers, ["name", "label", "full_name", "fullname", "individual_name", "prename", "surname"]),
    age: resolveColumn(headers, ["age", "age_at_exam", "current_age"]),
  };
}

/** The trimmed value in a column, or `fallback` when the column is missing or the row is too short. */
function trimmedCell(row: string[], col: number, fallback: string): string {
  return col !== -1 ? (row[col]?.trim() ?? fallback) : fallback;
}

/** The id of a data row. Falls back to the first column (or the second, when there is no id column). */
function headerRowId(row: string[], colId: number, useRow1AsId: boolean, rowNumber: number): string {
  const fallbackId = useRow1AsId ? (row[1]?.trim() ?? row[0]?.trim()) : row[0]?.trim();
  const byColumn = colId !== -1 ? row[colId]?.trim() : undefined;
  return byColumn ?? fallbackId ?? `row_${rowNumber}`;
}

/** Adds one person from a header-table row, unless the id is empty or already used. */
function addHeaderRow(row: string[], rowNumber: number, cols: HeaderColumns, useRow1AsId: boolean, acc: ParseAccumulator): void {
  const rawId = headerRowId(row, cols.id, useRow1AsId, rowNumber);
  if (!rawId || acc.seenIds.has(rawId)) {
    if (acc.seenIds.has(rawId)) acc.warnings.push(`Duplicate individual ID "${rawId}" at line ${rowNumber + 1}: skipped`);
    return;
  }
  acc.seenIds.add(rawId);

  const familyId = trimmedCell(row, cols.familyId, "FAM001");
  acc.familyIds.add(familyId);
  const father = trimmedCell(row, cols.father, "");
  const mother = trimmedCell(row, cols.mother, "");
  const { affected, level: affectedLevel } = parseAffectionLevel(trimmedCell(row, cols.affected, "").toLowerCase());
  acc.individuals.push({
    rawId,
    familyId,
    fatherId: !father || isMissingCode(father) ? null : father,
    motherId: !mother || isMissingCode(mother) ? null : mother,
    sex: sexFromCode(trimmedCell(row, cols.sex, "")),
    affected,
    affectedLevel,
    name: trimmedCell(row, cols.name, rawId),
    age: trimmedCell(row, cols.age, ""),
  });
}

/** Reads the rows under a header line. Each row is one person. */
function collectHeaderRows(lines: string[], headerLineIdx: number, acc: ParseAccumulator): void {
  const headers = lines[headerLineIdx]!.split(/[\t,;|]/).map(h => h.trim().toLowerCase().replace(/[\s_-]/g, ""));
  const cols = resolveHeaderColumns(headers);

  const useRow1AsId = cols.id === -1;
  if (useRow1AsId) {
    acc.warnings.push('No "id" column found in HaploPainter header — using second column as IDs (assuming FAMILY, PERSON order).');
  }

  for (let i = headerLineIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    addHeaderRow(line.split(/[\t,;|]/), i, cols, useRow1AsId, acc);
  }
}

export function parseHaploPainter(content: string, filename: string, layoutOptions?: ImportLayoutOptions): ParseResult {
  const acc: ParseAccumulator = { warnings: [], individuals: [], familyIds: new Set<string>(), seenIds: new Set<string>() };
  const lines = sanitizeContent(content).split("\n");
  const { explicitMode, headerLineIdx } = scanForFormat(lines);

  if (explicitMode) {
    collectExplicitRecords(lines, acc);
  } else if (headerLineIdx >= 0) {
    collectHeaderRows(lines, headerLineIdx, acc);
  }

  if (acc.individuals.length === 0) {
    acc.warnings.push("No valid individuals found in HaploPainter file.");
  }

  return buildParseResult(acc.individuals, acc.familyIds, filename, acc.warnings, layoutOptions);
}
