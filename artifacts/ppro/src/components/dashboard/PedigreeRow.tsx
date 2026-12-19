import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { ChevronRight } from "lucide-react";
import type { MouseEvent } from "react";
import { Link, useLocation } from "wouter";
import { PeopleStrip } from "@/components/dashboard/PeopleStrip";
import { MiniPedigreeGlyph } from "@/components/dashboard/glyphs";
import { usePedigreeOverview } from "@/hooks/use-pedigree-overview";
import { formatExactTimestamp, formatPatientName, formatRelativeTime } from "@/lib/dashboard-utils";

interface PedigreeRowProps {
  pedigree: PedigreeSummary;
  patient: Patient | undefined;
  selected: boolean;
  /** Set when a preview is shown beside the list: one click then selects the row instead of opening it. */
  onSelect?: () => void;
  onOpen: () => void;
}

export function PedigreeRow({ pedigree, patient, selected, onSelect, onOpen }: PedigreeRowProps) {
  const [, navigate] = useLocation();
  const { overview } = usePedigreeOverview(pedigree.id);
  // The saved count includes relatives the interview has not asked about; the loaded chart can leave them out.
  const peopleCount = overview?.people.length ?? pedigree.node_count;
  const href = `/pedigrees/${pedigree.id}`;

  const handleClick = (e: MouseEvent) => {
    // A mouse click has detail >= 1. Pressing Enter on a link has detail 0, and should open it.
    if (onSelect && e.detail > 0) {
      e.preventDefault();
      onSelect();
      return;
    }
    onOpen();
  };

  const handleDoubleClick = () => {
    onOpen();
    navigate(href);
  };

  return (
    <Link
      href={href}
      data-testid={`recent-pedigree-${pedigree.id}`}
      aria-current={selected ? "true" : undefined}
      onClick={handleClick}
      onDoubleClick={onSelect ? handleDoubleClick : undefined}
      onFocus={onSelect}
      className={`px-3.5 py-3 rounded-[13px] border flex items-start gap-3 select-none transition-[background-color,border-color,box-shadow] duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        selected ? "bg-card border-primary/50 surface-raised" : "border-transparent hover:bg-card/60"
      }`}
    >
      <span
        className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${
          selected ? "bg-primary/10 border-transparent text-primary" : "bg-card border-border text-foreground/80"
        }`}
      >
        <MiniPedigreeGlyph hasNodes={pedigree.node_count > 0} />
      </span>

      <span className="flex-1 min-w-0">
        <span className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-semibold tracking-tight text-foreground truncate">{pedigree.title}</span>
          <span
            className="text-xs text-muted-foreground tabular-nums shrink-0"
            title={formatExactTimestamp(pedigree.updated_at)}
          >
            {formatRelativeTime(pedigree.updated_at)}
          </span>
        </span>
        <span className="block text-[13px] text-muted-foreground mt-0.5 truncate tabular-nums">
          {patient ? formatPatientName(patient) : "No linked patient"} · {peopleCount}{" "}
          {peopleCount === 1 ? "individual" : "individuals"}
        </span>
        {overview && overview.people.length > 0 && (
          <span className="mt-2.5 flex items-center justify-between gap-3">
            <PeopleStrip people={overview.people} selected={selected} />
            <span
              className={`text-xs font-medium whitespace-nowrap tabular-nums ${
                selected && overview.affectedCount > 0 ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {overview.affectedCount > 0 ? `${overview.affectedCount} affected` : "None marked affected"}
            </span>
          </span>
        )}
      </span>

      {!onSelect && <ChevronRight className="mt-2.5 w-4 h-4 text-muted-foreground/60 shrink-0" aria-hidden="true" />}
    </Link>
  );
}
