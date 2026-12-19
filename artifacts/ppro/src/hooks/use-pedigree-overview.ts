import { useGetPedigree } from "@workspace/api-client-react";
import { useMemo } from "react";
import { buildPedigreeOverview } from "@/lib/pedigree-overview";

/** Loads one pedigree and sums up its chart. `overview` is null until it has loaded. */
export function usePedigreeOverview(id: number) {
  const { data, isError, refetch } = useGetPedigree(id);
  const overview = useMemo(() => (data ? buildPedigreeOverview(data.canvas_data) : null), [data]);
  return { overview, isError, refetch };
}
