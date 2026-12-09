// Sort columns for the pedigree list, and the function that orders the pedigrees by them.
import type { PedigreeSummary } from "@workspace/api-client-react";

export type PedigreeSortField = "title" | "patient" | "versions" | "updated";
export type PedigreeSortDir = "asc" | "desc";

export function sortPedigrees(pedigrees: PedigreeSummary[], sortField: PedigreeSortField, sortDir: PedigreeSortDir): PedigreeSummary[] {
  return [...pedigrees].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortField) {
      case "title": return dir * a.title.localeCompare(b.title);
      case "patient": return dir * ((a.patient_id ?? Number.MAX_SAFE_INTEGER) - (b.patient_id ?? Number.MAX_SAFE_INTEGER));
      case "versions": return dir * (a.version_count - b.version_count);
      case "updated": return dir * (new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime());
      default: return 0;
    }
  });
}
