import { useState } from "react";
import { useClearActivity } from "@workspace/api-client-react";
import { Dna } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/hooks/use-toast";
import { DashboardStats } from "@/pages/dashboard/DashboardStats";
import { ActivityPanel } from "@/pages/dashboard/ActivityPanel";
import { RecentPedigreesPanel } from "@/pages/dashboard/RecentPedigreesPanel";
import { QuickActions } from "@/pages/dashboard/QuickActions";

export default function Dashboard() {
  const clearActivity = useClearActivity();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  return (
    <section className="p-6 max-w-7xl mx-auto flex flex-col h-dvh">
      {/* Header */}
      <div className="mb-6 flex-shrink-0">
        <div className="flex items-center gap-3 mb-1.5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Dna className="w-4 h-4 text-primary" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Clinical Dashboard</h1>
        </div>
        <p className="text-base text-muted-foreground ml-11">Design family pedigrees, compute inheritance risks, and collaborate securely</p>
      </div>

      <DashboardStats />

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1 min-h-0">
        <ActivityPanel onRequestClear={() => setConfirmClearOpen(true)} />

        {/* Right column */}
        <div className="flex flex-col gap-4 min-h-0">
          <RecentPedigreesPanel />
          <QuickActions />
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear Activity History"
        message="Clear all activity history? This cannot be undone."
        confirmLabel="Clear"
        variant="destructive"
        onConfirm={() => {
          clearActivity.mutate(undefined, {
            onSuccess: () => setConfirmClearOpen(false),
            onError: () => toast({ title: "Could not clear activity", description: "The activity history was not cleared. Try again.", variant: "destructive" }),
          });
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </section>
  );
}
