import { useState } from "react";
import { useGetRecentActivity } from "@workspace/api-client-react";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { ScrollFade } from "@/pages/dashboard/ScrollFade";
import { ActivitySkeleton, ActivityItems } from "@/pages/dashboard/ActivityList";

/** The "Recent Activity" card: a count, View All / Show Less, Clear All, and the list. */
export function ActivityPanel({ onRequestClear }: { onRequestClear: () => void }) {
  const { data: recent, isLoading, isError, refetch } = useGetRecentActivity(20);
  const [showAllActivity, setShowAllActivity] = useState(false);
  const max = showAllActivity ? 20 : 10;

  return (
    <div className="lg:col-span-2 border border-border rounded-xl bg-card flex flex-col overflow-hidden">
      <ActivityHeader
        count={recent?.length ?? 0}
        max={max}
        showAll={showAllActivity}
        onToggleShowAll={() => setShowAllActivity(!showAllActivity)}
        onRequestClear={onRequestClear}
      />

      <ScrollFade>
        {isLoading ? <ActivitySkeleton count={5} />
          : isError ? <QueryErrorState title="Could not load activity" onRetry={() => refetch()} />
          : <ActivityItems items={recent} max={max} />}
      </ScrollFade>
    </div>
  );
}

function ActivityHeader({
  count, max, showAll, onToggleShowAll, onRequestClear,
}: {
  count: number;
  max: number;
  showAll: boolean;
  onToggleShowAll: () => void;
  onRequestClear: () => void;
}) {
  return (
    <div className="px-5 py-3.5 border-b border-border flex items-center justify-between flex-shrink-0">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-foreground">Recent Activity</span>
        {count > 0 && (
          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {Math.min(max, count)} of {count}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {count > 10 && (
          <button
            type="button"
            onClick={onToggleShowAll}
            className={`text-xs flex items-center gap-1 cursor-pointer transition-opacity ${showAll ? "text-primary font-semibold" : "text-primary hover:opacity-80"}`}
          >
            {showAll ? "Show Less" : "View All"}
            {showAll ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </button>
        )}
        {count > 0 && (
          <button
            type="button"
            onClick={onRequestClear}
            className="text-xs flex items-center gap-1 cursor-pointer text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="w-3 h-3" /> Clear All
          </button>
        )}
      </div>
    </div>
  );
}
