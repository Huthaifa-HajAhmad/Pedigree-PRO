import { parseBackendDate, type CollapsedActivityItem } from "@/lib/dashboard-utils";

export type ActivityDayBucket = "Today" | "Yesterday" | "Earlier";

export interface ActivityDayGroup {
  label: ActivityDayBucket;
  items: CollapsedActivityItem[];
}

/**
 * Partitions collapsed activity items into local calendar day buckets
 * ("Today", "Yesterday", "Earlier"), omitting empty buckets and preserving order.
 */
export function groupActivityByDay(items: CollapsedActivityItem[], nowMs: number = Date.now()): ActivityDayGroup[] {
  if (items.length === 0) return [];

  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();

  const buckets: Record<ActivityDayBucket, CollapsedActivityItem[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of items) {
    const parsed = parseBackendDate(item.timestamp);
    if (parsed && parsed.getTime() >= startOfToday) {
      buckets.Today.push(item);
    } else if (parsed && parsed.getTime() >= startOfYesterday) {
      buckets.Yesterday.push(item);
    } else {
      buckets.Earlier.push(item);
    }
  }

  const order: ActivityDayBucket[] = ["Today", "Yesterday", "Earlier"];
  return order.filter((label) => buckets[label].length > 0).map((label) => ({ label, items: buckets[label] }));
}
