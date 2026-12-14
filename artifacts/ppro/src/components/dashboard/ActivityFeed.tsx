import { ChevronDown, History, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Link } from "wouter";
import { ActivityToneIcon } from "@/components/dashboard/glyphs";
import { groupActivityByDay } from "@/lib/activity-grouping";
import { formatExactTimestamp, formatRelativeTime, type CollapsedActivityItem } from "@/lib/dashboard-utils";

interface ActivityFeedProps {
  items: CollapsedActivityItem[];
  hasRawActivity: boolean;
  isLoading: boolean;
  showAll: boolean;
  onToggleShowAll: () => void;
  onRequestClear: () => void;
  onOpenPedigree: (id: number, title: string) => void;
}

export function ActivityFeed({
  items,
  hasRawActivity,
  isLoading,
  showAll,
  onToggleShowAll,
  onRequestClear,
  onOpenPedigree,
}: ActivityFeedProps) {
  const visibleItems = useMemo(() => (showAll ? items : items.slice(0, 8)), [items, showAll]);
  const dayGroups = useMemo(() => groupActivityByDay(visibleItems), [visibleItems]);

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="h-12 px-4 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-foreground truncate">Recent Activity</h2>
          {items.length > 0 && (
            <span className="text-[11px] font-medium text-muted-foreground border border-border bg-muted px-1.5 py-0.5 rounded-md tabular-nums">
              {items.length}
            </span>
          )}
        </div>

        {hasRawActivity && (
          <button
            type="button"
            data-testid="clear-activity-button"
            onClick={onRequestClear}
            className="h-7 px-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-muted inline-flex items-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="divide-y divide-border/70">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="px-4 py-3 flex items-center gap-3 animate-pulse">
              <div className="w-7 h-7 rounded-lg bg-muted shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 w-36 rounded bg-muted" />
                <div className="h-2.5 w-20 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-5 py-9 text-center">
          <History className="w-5 h-5 text-muted-foreground/60 mx-auto mb-2" aria-hidden="true" />
          <p className="text-xs font-medium text-foreground">No recent activity</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Edits, new pedigrees, and profile updates appear here.
          </p>
        </div>
      ) : (
        <>
          <div>
            {dayGroups.map((group, groupIndex) => (
              <div key={group.label} data-testid="activity-day-group">
                <h3
                  className={`px-4 py-1.5 bg-muted/50 border-b border-border/70 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground ${
                    groupIndex > 0 ? "border-t" : ""
                  }`}
                >
                  {group.label}
                </h3>
                <div className="divide-y divide-border/70">
                  {group.items.map((item) => {
                    const rowContent = (
                      <>
                        <ActivityToneIcon tone={item.tone} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-foreground truncate">{item.target.title}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5">
                            <span>{item.actionLabel}</span>
                            {item.count > 1 && (
                              <span className="px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] font-medium text-muted-foreground tabular-nums">
                                {item.count}×
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className="text-[11px] text-muted-foreground tabular-nums text-right shrink-0"
                          title={formatExactTimestamp(item.timestamp)}
                        >
                          {formatRelativeTime(item.timestamp)}
                        </span>
                      </>
                    );

                    if (item.target.href) {
                      return (
                        <Link
                          key={item.id}
                          href={item.target.href}
                          data-testid={`activity-${item.id}`}
                          onClick={() => {
                            if (item.target.pedigreeId !== undefined) {
                              onOpenPedigree(item.target.pedigreeId, item.target.title);
                            }
                          }}
                          className="px-4 py-2.5 flex items-center gap-3 hover:bg-muted transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          {rowContent}
                        </Link>
                      );
                    }

                    return (
                      <div
                        key={item.id}
                        data-testid={`activity-${item.id}`}
                        className="px-4 py-2.5 flex items-center gap-3"
                      >
                        {rowContent}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {items.length > 8 && (
            <button
              type="button"
              onClick={onToggleShowAll}
              className="w-full px-4 py-2.5 border-t border-border/70 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center justify-center gap-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer"
            >
              {showAll ? "Show fewer" : `Show all ${items.length} events`}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${showAll ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          )}
        </>
      )}
    </div>
  );
}
