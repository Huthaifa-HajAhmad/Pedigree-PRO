import { UserCircle, Activity, TrendingUp, Dna } from "lucide-react";
import { StatsGrid } from "@/components/shared/StatsGrid";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { useGetDashboardStats } from "@workspace/api-client-react";

/** The four headline counters across the top of the dashboard. */
export function DashboardStats() {
  const { data: stats, isLoading, isError, refetch } = useGetDashboardStats();

  return (
    <div className="flex-shrink-0 mb-5">
      {isError ? (
        <QueryErrorState title="Could not load dashboard statistics" onRetry={() => refetch()} />
      ) : (
      <StatsGrid
        isLoading={isLoading}
        stats={[
          { label: "Total Patients",  value: stats?.total_patients ?? 0,     icon: Activity,    sub: "Registered",     href: "/patients" },
          { label: "Pedigrees",       value: stats?.total_pedigrees ?? 0,    icon: Dna,         sub: "Active",         href: "/pedigrees" },
          { label: "This Week",       value: stats?.pedigrees_this_week ?? 0, icon: TrendingUp, sub: "New pedigrees",  href: "/pedigrees" },
          { label: "Profiles",        value: stats?.total_profiles ?? 0,     icon: UserCircle,  sub: "On this device", href: "/profiles" },
        ]}
      />
      )}
    </div>
  );
}
