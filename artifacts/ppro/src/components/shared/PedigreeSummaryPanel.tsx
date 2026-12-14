import { Clock, GitCommitHorizontal, Link2, ShieldAlert, Users } from "lucide-react";
import { useMemo } from "react";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

interface PedigreeSummaryPanelProps {
  title: string;
  subtitle: string;
  nodes: PedigreeNode[];
  edges: PedigreeEdge[];
  footerText?: string;
}

export function PedigreeSummaryPanel({ title, subtitle, nodes, edges, footerText }: PedigreeSummaryPanelProps) {
  const totalIndividuals = nodes.length;
  const relationshipCount = edges.length;
  const affectedCount = useMemo(() => nodes.filter((n) => n.affected).length, [nodes]);
  const carrierCount = useMemo(() => nodes.filter((n) => n.carrier && !n.affected).length, [nodes]);

  const metrics = [
    { label: "Individuals", value: totalIndividuals, icon: Users },
    { label: "Relationships", value: relationshipCount, icon: Link2 },
    { label: "Affected", value: affectedCount, icon: ShieldAlert },
    { label: "Carriers", value: carrierCount, icon: GitCommitHorizontal },
  ];

  return (
    <div className="w-full md:w-[248px] bg-sidebar p-5 flex flex-col justify-between gap-5 border-b md:border-b-0 md:border-r border-border shrink-0">
      <div className="space-y-5 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">Active pedigree</p>
          <p
            className="text-base font-semibold text-foreground tracking-tight mt-0.5 truncate"
            title={title || "Untitled Pedigree"}
          >
            {title || "Untitled Pedigree"}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5 text-[11px] text-muted-foreground tabular-nums">
            <Clock className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
            <span className="truncate">{subtitle}</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Canvas summary</p>
          <div className="rounded-lg border border-border bg-card divide-y divide-border/70">
            {metrics.map(({ label, value, icon: Icon }) => (
              <div key={label} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </span>
                <span className="font-semibold text-foreground tabular-nums shrink-0">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {footerText && <p className="text-[11px] text-muted-foreground leading-relaxed hidden md:block">{footerText}</p>}
    </div>
  );
}
