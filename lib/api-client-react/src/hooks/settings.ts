/** React Query hooks for app preferences (the theme). */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getPreferences, savePreferences } from "../backend-client/settings";
import { queryKeys } from "./query-keys";

export function useGetPreferences() {
  return useQuery({
    queryKey: queryKeys.preferences,
    queryFn: () => getPreferences(),
  });
}

export function useSavePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (theme: string) => savePreferences(theme),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.preferences }),
  });
}
