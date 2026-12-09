/** Dashboard counts and the recent activity log. */

import { apiCall } from "../adapter";

export interface DashboardStats {
  total_patients: number;
  total_pedigrees: number;
  total_profiles: number;
  pedigrees_this_week: number;
  pedigrees_this_month: number;
}

export interface ActivityItem {
  id: number;
  action: string;
  subject: string;
  actor_key: string | null;
  timestamp: string;
}

export function getDashboardStats(): Promise<DashboardStats> {
  return apiCall<DashboardStats>("get_dashboard_stats");
}

export function getRecentActivity(limit?: number): Promise<ActivityItem[]> {
  return apiCall<ActivityItem[]>("get_recent_activity", limit ? { limit } : undefined);
}

export function clearActivityLog(): Promise<void> {
  return apiCall<void>("clear_activity_log");
}
