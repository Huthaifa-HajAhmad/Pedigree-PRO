import type { PedigreeVersionSummary } from "@workspace/api-client-react";

/** A saved version with its counts and its date and time already formatted for display. */
export interface VersionItem extends PedigreeVersionSummary {
  nodesCount: number;
  coupleCount: number;
  dateText: string;
  timeText: string;
}

function formatDate(createdAt: string): string {
  try {
    return new Date(createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" });
  } catch {
    return "—";
  }
}

function formatTime(createdAt: string): string {
  try {
    return new Date(createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

/** Adds the counts and the display date and time to each version. */
export function toVersionItems(versions: PedigreeVersionSummary[] | undefined): VersionItem[] {
  if (!versions) return [];
  return versions.map((v) => ({
    ...v,
    nodesCount: v.nodes_count ?? 0,
    coupleCount: v.couple_count ?? 0,
    dateText: formatDate(v.created_at),
    timeText: formatTime(v.created_at),
  }));
}
