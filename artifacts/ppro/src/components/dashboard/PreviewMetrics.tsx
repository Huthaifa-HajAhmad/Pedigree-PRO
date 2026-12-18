import type { PedigreeSummary } from "@workspace/api-client-react";
import { Activity, GitBranch, TriangleAlert } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import { formatRelativeTime } from "@/lib/dashboard-utils";
import type { PedigreeOverview } from "@/lib/pedigree-overview";
import type { ValidationIssue } from "@/lib/validate-pedigree";

interface PreviewMetricsProps {
  pedigree: PedigreeSummary;
  /** Null while the chart is loading, failed to load, or has no people. */
  family: PedigreeOverview | null;
  issues: ValidationIssue[] | null;
}

export function PreviewMetrics({ pedigree, family, issues }: PreviewMetricsProps) {
  const errorCount = issues?.filter((i) => i.severity === "error").length ?? 0;
  return (
    <dl className="rounded-2xl border border-border bg-card surface-raised grid grid-cols-3 divide-x divide-border">
      <Metric
        icon={Activity}
        label="Marked affected"
        value={family?.affectedCount ?? "—"}
        note={family ? `of ${family.people.length} people` : undefined}
      />
      <Metric
        icon={GitBranch}
        label="Saved versions"
        value={pedigree.version_count}
        note={`edited ${formatRelativeTime(pedigree.updated_at).toLowerCase()}`}
      />
      <Metric
        icon={TriangleAlert}
        label="Issues found"
        value={issues?.length ?? "—"}
        note={errorCount > 0 ? `${errorCount} ${errorCount === 1 ? "error" : "errors"}` : undefined}
      />
    </dl>
  );
}

interface MetricProps {
  icon: ElementType;
  label: string;
  value: ReactNode;
  note?: string;
}

function Metric({ icon: Icon, label, value, note }: MetricProps) {
  return (
    <div className="px-4 py-3.5 min-w-0">
      <dt className="text-[13px] text-muted-foreground flex items-center gap-1.5">
        <Icon className="hidden @xl:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <span className="text-2xl leading-none font-semibold tracking-tight text-foreground tabular-nums">{value}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}
