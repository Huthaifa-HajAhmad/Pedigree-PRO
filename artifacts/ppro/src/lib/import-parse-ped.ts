import { buildParseResult } from "./import-canvas-data";
import { cellOf, sanitizeContent } from "./import-text";
import type { Individual, ImportLayoutOptions, ParseResult } from "./import-types";
import { affectedFromStatus, type PhenotypeStatus } from "./risk-phenotype";

// ---------------------------------------------------------------------------
// PLINK PED format parser
// ---------------------------------------------------------------------------
// PLINK convention: 0 = missing (not examined), 1 = unaffected, 2 = affected. Any other code is also not examined.
function plinkPhenotypeStatus(code: string): PhenotypeStatus {
  return code === "2" ? "affected" : code === "1" ? "unaffected" : "unknown";
}

/** Builds one person from the six PED columns. The caller has already checked that there are at least six. */
function pedRowToIndividual(cols: string[]): Individual {
  const famId = cellOf(cols, 0, "");
  const indId = cellOf(cols, 1, "");
  const fatId = cellOf(cols, 2, "");
  const matId = cellOf(cols, 3, "");
  const sexCode = cellOf(cols, 4, "");
  const phenotypeStatus = plinkPhenotypeStatus(cellOf(cols, 5, ""));
  const affected = affectedFromStatus(phenotypeStatus);
  return {
    rawId: indId,
    familyId: famId,
    fatherId: fatId === "0" || fatId === "." ? null : fatId,
    motherId: matId === "0" || matId === "." ? null : matId,
    sex: sexCode === "1" ? "male" : sexCode === "2" ? "female" : "unknown",
    affected,
    affectedLevel: affected ? 2 : 0,
    phenotypeStatus,
    name: indId,
    age: "",
  };
}

export function parsePed(content: string, filename: string, layoutOptions?: ImportLayoutOptions): ParseResult {
  const warnings: string[] = [];
  const individuals: Individual[] = [];
  const familyIds = new Set<string>();
  const seenIds = new Set<string>();

  const lines = sanitizeContent(content).split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const raw = line.trim();
    if (!raw || raw.startsWith("#")) continue;

    const cols = raw.split(/\s+/);
    if (cols.length < 6) {
      warnings.push(`Line ${i + 1}: expected ≥6 columns, got ${cols.length} — skipped`);
      continue;
    }

    const individual = pedRowToIndividual(cols);
    if (seenIds.has(individual.rawId)) {
      warnings.push(`Duplicate individual ID "${individual.rawId}" at line ${i + 1}: skipped`);
      continue;
    }
    seenIds.add(individual.rawId);
    familyIds.add(individual.familyId);
    individuals.push(individual);
  }

  if (individuals.length === 0) {
    warnings.push("No valid individuals found in file.");
  }

  return buildParseResult(individuals, familyIds, filename, warnings, layoutOptions);
}
