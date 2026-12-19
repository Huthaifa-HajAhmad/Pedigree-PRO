import {
  useClearActivity,
  useGetDashboardStats,
  useGetRecentActivity,
  useListPatients,
  useListPedigrees,
  useListProfiles,
} from "@workspace/api-client-react";
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import { ActivityFeed } from "@/components/dashboard/ActivityFeed";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { PedigreeWorkbench } from "@/components/dashboard/PedigreeWorkbench";
import { QuickCreateDialog } from "@/components/dashboard/QuickCreateDialog";
import { RecentPatients } from "@/components/dashboard/RecentPatients";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { toast } from "@/hooks/use-toast";
import { buildActivityLookupMaps, collapseConsecutiveActivity } from "@/lib/dashboard-utils";

export default function Dashboard() {
  const [, navigate] = useLocation();
  const { openTab } = usePedigreeTabs();

  const { data: stats } = useGetDashboardStats();
  const { data: recent, isLoading: recentLoading } = useGetRecentActivity(40);
  const { data: pedigrees, isLoading: pedigreesLoading } = useListPedigrees();
  const { data: patients, isLoading: patientsLoading } = useListPatients();
  const { data: profiles } = useListProfiles();

  const clearActivity = useClearActivity();

  const [showAllActivity, setShowAllActivity] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const activeProfile = profiles?.[0] ?? null;

  const lookups = useMemo(
    () => buildActivityLookupMaps(pedigrees, patients, profiles),
    [pedigrees, patients, profiles],
  );

  const collapsedActivity = useMemo(() => collapseConsecutiveActivity(recent, lookups), [recent, lookups]);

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

  const totals = useMemo(
    () => ({
      pedigrees: stats?.total_pedigrees ?? pedigrees?.length ?? 0,
      pedigreesThisWeek: stats?.pedigrees_this_week ?? 0,
      individuals: (pedigrees ?? []).reduce((sum, p) => sum + p.node_count, 0),
      patients: stats?.total_patients ?? patients?.length ?? 0,
      versions: (pedigrees ?? []).reduce((sum, p) => sum + p.version_count, 0),
    }),
    [stats, pedigrees, patients],
  );

  return (
    <section className="max-w-[1680px] mx-auto px-5 sm:px-6 py-6">
      <div className="@container space-y-5">
        <DashboardHeader activeProfile={activeProfile} totals={totals} onNewPedigree={() => setCreateOpen(true)} />

        <PedigreeWorkbench
          pedigrees={pedigrees}
          patientsById={lookups.patientsById}
          isLoading={pedigreesLoading}
          onOpenPedigree={openTab}
          onNewPedigree={() => setCreateOpen(true)}
          belowList={
            !patientsLoading && (
              <RecentPatients
                patients={recentPatients}
                totalCount={patients?.length ?? 0}
                pedigreeCountByPatient={pedigreeCountByPatient}
              />
            )
          }
          belowPreview={
            <ActivityFeed
              items={collapsedActivity}
              hasRawActivity={Boolean(recent && recent.length > 0)}
              isLoading={recentLoading}
              showAll={showAllActivity}
              onToggleShowAll={() => setShowAllActivity((v) => !v)}
              onRequestClear={() => setClearConfirmOpen(true)}
              onOpenPedigree={openTab}
            />
          }
        />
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
