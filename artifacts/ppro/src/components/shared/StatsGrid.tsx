import type { ElementType } from "react";
import { Link } from "wouter";

export interface StatCardProps {
  label: string;
  value: number | string;
  icon: ElementType;
  sub?: string;
  href?: string;
}

function StatCell({ label, value, icon: Icon, sub, href }: StatCardProps) {
  const inner = (
    <div className="flex flex-col gap-2 min-w-0 transition-transform duration-150 group-active:scale-[0.96]">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon
          className="w-3.5 h-3.5 text-muted-foreground/80 group-hover:text-primary shrink-0 transition-colors duration-150"
          aria-hidden="true"
        />
      </div>
      <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums leading-none">{value}</span>
      {sub && (
        <span data-testid="stat-card-sub" className="text-[11px] leading-snug text-muted-foreground">
          {sub}
        </span>
      )}
    </div>
  );

  const cellClasses =
    "bg-card hover:bg-muted h-full min-w-0 px-4 py-3.5 block group transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

  if (href) {
    return (
      <Link href={href} data-testid="stat-card" className={cellClasses}>
        {inner}
      </Link>
    );
  }

  return (
    <div data-testid="stat-card" className={cellClasses}>
      {inner}
    </div>
  );
}

interface StatsGridProps {
  stats: StatCardProps[];
  isLoading?: boolean;
}

export function StatsGrid({ stats, isLoading }: StatsGridProps) {
  if (isLoading) {
    return (
      <div className="@container">
        <div className="grid grid-cols-2 @xl:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
          {Array.from({ length: stats.length || 4 }).map((_, i) => (
            <div key={i} className="bg-card px-4 py-3.5 flex flex-col gap-2 animate-pulse">
              <div className="h-3 w-16 rounded bg-muted" />
              <div className="h-6 w-12 rounded bg-muted" />
              <div className="h-2.5 w-24 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="@container">
      <div className="grid grid-cols-2 @xl:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {stats.map((stat) => (
          <StatCell key={stat.label} {...stat} />
        ))}
      </div>
    </div>
  );
}
