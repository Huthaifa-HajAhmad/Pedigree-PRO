import { Activity, Clock } from "lucide-react";
import type { ActivityItem } from "@workspace/api-client-react";
import { formatDateSafe } from "@/pages/dashboard/format-date";

/** Placeholder rows shown while the activity log loads. */
export function ActivitySkeleton({ count }: { count: number }) {
  return (
    <>
      {[...Array(count)].map((_, i) => (
        <div key={i} className="px-5 py-3.5 flex items-center gap-4 animate-pulse">
          <div className="w-8 h-8 bg-muted rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 bg-muted rounded w-48" />
            <div className="h-2 bg-muted rounded w-32" />
          </div>
          <div className="h-2 bg-muted rounded w-16" />
        </div>
      ))}
    </>
  );
}

/** The first `max` activity entries, or a message when the log is empty. */
export function ActivityItems({ items, max }: { items: ActivityItem[] | undefined; max: number }) {
  if (!items) return null;
  if (items.length === 0) {
    return <div className="px-5 py-8 text-center text-muted-foreground text-sm">No activity yet.</div>;
  }
  return (
    <>
      {items.slice(0, max).map((a) => (
        <div key={a.id} data-testid={`activity-${a.id}`} className="px-5 py-3.5 flex items-center gap-4">
          <div className="w-8 h-8 border border-border rounded-lg flex items-center justify-center flex-shrink-0">
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">{a.subject}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              <span className="text-primary font-medium">{a.action}</span>
            </div>
          </div>
          <div className="text-xs text-muted-foreground flex-shrink-0 flex items-center gap-1.5">
            <Clock className="w-3 h-3" />
            {formatDateSafe(a.timestamp)}
          </div>
        </div>
      ))}
    </>
  );
}
