// Sort columns for the patient list, and the function that orders the patients by them.
import type { Patient } from "@workspace/api-client-react";

export type PatientSortField = "name" | "sex" | "updated";
export type PatientSortDir = "asc" | "desc";

export function sortPatients(patients: Patient[], sortField: PatientSortField, sortDir: PatientSortDir): Patient[] {
  return [...patients].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortField) {
      case "name": return dir * `${a.last_name}, ${a.first_name}`.localeCompare(`${b.last_name}, ${b.first_name}`);
      case "sex": return dir * (a.sex ?? "").localeCompare(b.sex ?? "");
      case "updated": return dir * (new Date(a.updated_at ?? a.created_at).getTime() - new Date(b.updated_at ?? b.created_at).getTime());
      default: return 0;
    }
  });
}
