/** React Query hooks for dashboard counts and the recent activity log. */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getDashboardStats, getRecentActivity, clearActivityLog } from "../backend-client/dashboard";
import { queryKeys } from "./query-keys";

export function useGetDashboardStats() {
  return useQuery({
    queryKey: queryKeys.dashboardStats,
    queryFn: () => getDashboardStats(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useGetRecentActivity(limit?: number) {
  return useQuery({
    queryKey: [...queryKeys.recentActivity, limit],
    queryFn: () => getRecentActivity(limit),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useClearActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => clearActivityLog(),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.recentActivity }); },
    onError: (err) => { console.error("Failed to clear activity log:", err); },
  });
}
