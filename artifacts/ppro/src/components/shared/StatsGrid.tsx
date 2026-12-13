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
    <div className="px-4 py-3.5 flex flex-col gap-1.5 min-w-0 group transition-colors duration-150 hover:bg-accent/40">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[11px] font-medium text-muted-foreground truncate">{label}</span>
        <Icon
          className="w-3.5 h-3.5 text-muted-foreground/70 group-hover:text-primary shrink-0 transition-colors duration-150"
          aria-hidden="true"
        />
      </div>
      <div className="flex items-baseline gap-2 min-w-0">
        <span className="text-xl font-semibold tracking-tight text-foreground tabular-nums leading-none">{value}</span>
        {sub && <span className="text-[11px] text-muted-foreground truncate">{sub}</span>}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {inner}
      </Link>
    );
  }
  return inner;
}

interface StatsGridProps {
  stats: StatCardProps[];
  isLoading?: boolean;
}

export function StatsGrid({ stats, isLoading }: StatsGridProps) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-border/80 bg-card grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-border/60 overflow-hidden">
        {Array.from({ length: stats.length || 4 }).map((_, i) => (
          <div key={i} className="px-4 py-3.5 space-y-2 animate-pulse">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-5 w-14 rounded bg-muted" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border/80 bg-card grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 divide-x divide-border/60 overflow-hidden">
      {stats.map((stat) => (
        <StatCell key={stat.label} {...stat} />
      ))}
    </div>
  );
}
