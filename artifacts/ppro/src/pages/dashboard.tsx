import {
  useClearActivity,
  useGetDashboardStats,
  useGetRecentActivity,
  useListPatients,
  useListPedigrees,
  useListProfiles,
} from "@workspace/api-client-react";
import { Dna, GitBranch, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { QuickCreateDialog } from "@/components/dashboard/QuickCreateDialog";
import { RecentPatients } from "@/components/dashboard/RecentPatients";
import { RecentPedigrees } from "@/components/dashboard/RecentPedigrees";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatsGrid } from "@/components/shared/StatsGrid";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { toast } from "@/hooks/use-toast";
import { buildActivityLookupMaps, collapseConsecutiveActivity, formatPatientName } from "@/lib/dashboard-utils";

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { openTab } = usePedigreeTabs();

  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: recent, isLoading: recentLoading } = useGetRecentActivity(40);
  const { data: pedigrees, isLoading: pedigreesLoading } = useListPedigrees();
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const { data: profiles } = useListProfiles();

  const clearActivity = useClearActivity();

  const [pedigreeFilter, setPedigreeFilter] = useState("");
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const activeProfile = profiles?.[0] ?? null;

  const lookups = useMemo(
    () => buildActivityLookupMaps(pedigrees, patients, profiles),
    [pedigrees, patients, profiles],
  );

  const collapsedActivity = useMemo(() => collapseConsecutiveActivity(recent, lookups), [recent, lookups]);

  const sortedPedigrees = useMemo(() => {
    if (!pedigrees) return [];
    const query = pedigreeFilter.trim().toLowerCase();
    return [...pedigrees]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .filter((p) => {
        if (!query) return true;
        if (p.title.toLowerCase().includes(query)) return true;
        if (p.patient_id) {
          const patient = lookups.patientsById.get(p.patient_id);
          if (patient && formatPatientName(patient).toLowerCase().includes(query)) return true;
        }
        return false;
      });
  }, [pedigrees, pedigreeFilter, lookups.patientsById]);

  const pedigreeCountByPatient = useMemo(() => {
    const counts = new Map<number, number>();
    for (const p of pedigrees ?? []) {
      if (p.patient_id !== null) {
        counts.set(p.patient_id, (counts.get(p.patient_id) ?? 0) + 1);
      }
    }
    return counts;
  }, [pedigrees]);

  const recentPatients = useMemo(() => {
    if (!patients) return [];
    return [...patients]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 4);
  }, [patients]);

  const totalIndividuals = useMemo(
    () => (pedigrees ?? []).reduce((sum, p) => sum + (p.node_count ?? 0), 0),
    [pedigrees],
  );

  const totalVersions = useMemo(
    () => (pedigrees ?? []).reduce((sum, p) => sum + (p.version_count ?? 0), 0),
    [pedigrees],
  );

  const visiblePedigrees = sortedPedigrees.slice(0, 8);
  const totalPedigrees = stats?.total_pedigrees ?? pedigrees?.length ?? 0;
  const totalPatients = stats?.total_patients ?? patients?.length ?? 0;

  return (
    <section className="max-w-6xl mx-auto px-5 sm:px-6 py-6">
      <div className="@container space-y-5">
        <DashboardHeader
          activeProfile={activeProfile}
          totalPedigrees={totalPedigrees}
          totalPatients={totalPatients}
          onNewPedigree={() => setCreateOpen(true)}
        />

        <StatsGrid
          isLoading={statsLoading && pedigreesLoading}
          stats={[
            {
              label: "Pedigrees",
              value: totalPedigrees,
              icon: Dna,
              sub: stats?.pedigrees_this_week ? `+${stats.pedigrees_this_week} this week` : "Active charts",
              href: "/pedigrees",
            },
            {
              label: "Individuals",
              value: totalIndividuals,
              icon: Users,
              sub: "Mapped nodes",
              href: "/pedigrees",
            },
            {
              label: "Patients",
              value: totalPatients,
              icon: UserPlus,
              sub: "Registered",
              href: "/patients",
            },
            {
              label: "Versions",
              value: totalVersions,
              icon: GitBranch,
              sub: "Saved snapshots",
              href: "/pedigrees",
            },
          ]}
        />

        <div className="grid grid-cols-1 @2xl:grid-cols-12 gap-4 items-start">
          <div className="@2xl:col-span-7 space-y-4 min-w-0">
            <RecentPedigrees
              pedigrees={pedigrees}
              visiblePedigrees={visiblePedigrees}
              patientsById={lookups.patientsById}
              isLoading={pedigreesLoading}
              filter={pedigreeFilter}
              onFilterChange={setPedigreeFilter}
              onOpenPedigree={openTab}
              onNewPedigree={() => setCreateOpen(true)}
            />

            {!patientsLoading && (
              <RecentPatients
                patients={recentPatients}
                totalCount={patients?.length ?? 0}
                pedigreeCountByPatient={pedigreeCountByPatient}
              />
            )}
          </div>

          <div className="@2xl:col-span-5 min-w-0">
            <ActivityFeed
              items={collapsedActivity}
              hasRawActivity={Boolean(recent && recent.length > 0)}
              isLoading={recentLoading}
              showAll={showAllActivity}
              onToggleShowAll={() => setShowAllActivity((v) => !v)}
              onRequestClear={() => setClearConfirmOpen(true)}
              onOpenPedigree={openTab}
            />
          </div>
        </div>
      </div>

      <QuickCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        activeProfile={activeProfile}
        patients={patients}
        onCreated={(id, title) => {
          openTab(id, title);
          navigate(`/pedigrees/${id}`);
        }}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear Activity History"
        message="Remove all logged workspace activity events from this device? Your pedigrees, versions, and patient records are not affected."
        confirmLabel="Clear Activity"
        cancelLabel="Cancel"
        variant="destructive"
        isPending={clearActivity.isPending}
        onConfirm={() => {
          clearActivity.mutate(undefined, {
            onSuccess: () => setClearConfirmOpen(false),
            onError: (err) => {
              toast({
                title: "Could not clear activity",
                description: err instanceof Error ? err.message : "An unexpected error occurred.",
                variant: "destructive",
              });
            },
          });
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </section>
  );
}
