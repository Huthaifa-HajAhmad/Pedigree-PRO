import { buildParseResult, rejectedFile } from "./import-canvas-data";
import { cellOf, isMissingCode, parseAffectionLevel, parseCSVLine, resolveColumn, sanitizeContent, sexFromCode } from "./import-text";
import type { Individual, ImportLayoutOptions, ParseResult } from "./import-types";

// ---------------------------------------------------------------------------
// CSV (UTF-8) parser — flexible column detection
// ---------------------------------------------------------------------------

interface CsvColumns {
  id: number;
  familyId: number;
  father: number;
  mother: number;
  sex: number;
  affected: number;
  name: number;
  age: number;
}

/** Finds the column number for each field by its header name. -1 means the column is missing. */
function resolveCsvColumns(headers: string[]): CsvColumns {
  return {
    id: resolveColumn(headers, ["id", "individual_id", "individualid", "person_id", "personid", "ind_id"]),
    familyId: resolveColumn(headers, ["family_id", "familyid", "fam_id", "famid", "family"]),
    father: resolveColumn(headers, ["father_id", "fatherid", "father", "paternal_id", "dad_id", "patid"]),
    mother: resolveColumn(headers, ["mother_id", "motherid", "mother", "maternal_id", "mom_id", "matid"]),
    sex: resolveColumn(headers, ["sex", "gender", "sex_code"]),
    affected: resolveColumn(headers, ["affected", "phenotype", "affection", "status", "disease"]),
    name: resolveColumn(headers, ["name", "label", "full_name", "fullname", "individual_name"]),
    age: resolveColumn(headers, ["age", "age_at_exam", "current_age"]),
  };
}

/** True when the header has at least one pedigree column (id, sex, father, mother or affection). */
function hasPedigreeColumns(cols: CsvColumns): boolean {
  return [cols.id, cols.sex, cols.father, cols.mother, cols.affected].some((c) => c !== -1);
}

/** Reads one data row. Returns null when the row has no id. Missing ids use the row number. */
function csvRowToIndividual(row: string[], rowIndex: number, cols: CsvColumns): Individual | null {
  const rawId = cellOf(row, cols.id, `row_${rowIndex}`);
  if (!rawId) return null;
  const famId = cellOf(row, cols.familyId, "FAM001");
  const father = cellOf(row, cols.father, "");
  const mother = cellOf(row, cols.mother, "");
  const sex = sexFromCode(cellOf(row, cols.sex, ""));
  const { affected, level: affectedLevel } = parseAffectionLevel(cellOf(row, cols.affected, "").toLowerCase());
  const name = cellOf(row, cols.name, rawId);
  const age = cellOf(row, cols.age, "");
  const fatherId = !father || isMissingCode(father) ? null : father;
  const motherId = !mother || isMissingCode(mother) ? null : mother;

  return { rawId, familyId: famId, fatherId, motherId, sex, affected, affectedLevel, name, age };
}

export function parseCsv(content: string, filename: string, layoutOptions?: ImportLayoutOptions): ParseResult {
  const warnings: string[] = [];
  const lines = sanitizeContent(content).split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
  if (lines.length < 2) {
    return rejectedFile(filename, "File is empty or has only a header row.");
  }

  const firstLine = lines[0] ?? "";
  const delimiter = firstLine.includes("\t") ? "\t" : ",";
  const headers = parseCSVLine(firstLine, delimiter).map((h) => h.replace(/^["']|["']$/g, ""));
  const cols = resolveCsvColumns(headers);
  if (!hasPedigreeColumns(cols)) {
    return rejectedFile(filename, "Invalid file format: No pedigree columns (ID, Sex, Father, Mother, Affected) were found. Please check the file format.");
  }

  if (cols.id === -1) {
    warnings.push('No "id" column found — using row numbers as IDs.');
  }

  const individuals: Individual[] = [];
  const familyIds = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const individual = csvRowToIndividual(parseCSVLine(line, delimiter), i, cols);
    if (!individual) continue;
    familyIds.add(individual.familyId);
    individuals.push(individual);
  }

  if (individuals.length === 0) {
    warnings.push("No valid rows found in CSV.");
  }

  return buildParseResult(individuals, familyIds, filename, warnings, layoutOptions);
}
