// Search and sort state for the patient list, plus the list itself from the API.
import { useState } from "react";
import { useListPatients } from "@workspace/api-client-react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { sortPatients, type PatientSortDir, type PatientSortField } from "@/pages/patients/patientSort";

export function usePatientList() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [sortField, setSortField] = useState<PatientSortField>("updated");
  const [sortDir, setSortDir] = useState<PatientSortDir>("desc");

  const { data: patients, isLoading, isError, refetch } = useListPatients(debouncedSearch || undefined);

  const toggleSort = (field: PatientSortField) => {
    if (sortField === field) { setSortDir(sortDir === "asc" ? "desc" : "asc"); }
    else { setSortField(field); setSortDir(field === "name" ? "asc" : "desc"); }
  };

  return {
    search,
    setSearch,
    patients,
    sortedPatients: patients ? sortPatients(patients, sortField, sortDir) : [],
    sortField,
    sortDir,
    toggleSort,
    isLoading,
    isError,
    refetch,
  };
}
