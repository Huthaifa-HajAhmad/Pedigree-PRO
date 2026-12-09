// Search and sort state for the pedigree list, plus the list from the API. Closes tabs for pedigrees that no longer exist.
import { useEffect, useState } from "react";
import { useListPedigrees } from "@workspace/api-client-react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { sortPedigrees, type PedigreeSortDir, type PedigreeSortField } from "@/pages/pedigrees/pedigreeSort";

export function usePedigreeList(pruneStaleTabs: (ids: Set<number>) => void) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [sortField, setSortField] = useState<PedigreeSortField>("updated");
  const [sortDir, setSortDir] = useState<PedigreeSortDir>("desc");

  const { data: pedigrees, isLoading, isError, refetch } = useListPedigrees({ search: debouncedSearch || undefined });
  // Tabs must be pruned against the full list. The search-filtered list hides
  // pedigrees that still exist, and would close their open tabs.
  const { data: allPedigrees } = useListPedigrees();

  useEffect(() => {
    if (allPedigrees) {
      pruneStaleTabs(new Set(allPedigrees.map((p) => p.id)));
    }
  }, [allPedigrees, pruneStaleTabs]);

  const toggleSort = (field: PedigreeSortField) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir(field === "title" ? "asc" : "desc");
    }
  };

  return {
    search,
    setSearch,
    pedigrees,
    sortedPedigrees: pedigrees ? sortPedigrees(pedigrees, sortField, sortDir) : [],
    sortField,
    sortDir,
    toggleSort,
    isLoading,
    isError,
    refetch,
  };
}
