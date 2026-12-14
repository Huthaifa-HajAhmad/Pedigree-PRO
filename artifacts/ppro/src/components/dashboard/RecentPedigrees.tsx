import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { ChevronRight, Clock, GitBranch, Plus, Search, Upload } from "lucide-react";
import { Link } from "wouter";
import { ImportDialog } from "@/components/ImportDialog";
import { MiniPedigreeGlyph } from "@/components/dashboard/glyphs";
import { formatExactTimestamp, formatPatientName, formatRelativeTime } from "@/lib/dashboard-utils";

interface RecentPedigreesProps {
  pedigrees: PedigreeSummary[] | undefined;
  visiblePedigrees: PedigreeSummary[];
  patientsById: Map<number, Patient>;
  isLoading: boolean;
  filter: string;
  onFilterChange: (value: string) => void;
  onOpenPedigree: (id: number, title: string) => void;
  onNewPedigree: () => void;
}

export function RecentPedigrees({
  pedigrees,
  visiblePedigrees,
  patientsById,
  isLoading,
  filter,
  onFilterChange,
  onOpenPedigree,
  onNewPedigree,
}: RecentPedigreesProps) {
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="h-12 px-4 border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-foreground truncate">Recent Pedigrees</h2>
          {pedigrees && pedigrees.length > 0 && (
            <span className="text-[11px] font-medium text-muted-foreground border border-border bg-muted px-1.5 py-0.5 rounded-md tabular-nums">
              {pedigrees.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {pedigrees && pedigrees.length > 3 && (
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filter}
                onChange={(e) => onFilterChange(e.target.value)}
                placeholder="Filter…"
                aria-label="Filter recent pedigrees"
                className="h-7 w-32 sm:w-40 pl-7 pr-2 rounded-lg border border-border bg-muted/40 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/60 focus:bg-card focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150"
              />
            </div>
          )}
          <Link
            href="/pedigrees"
            className="h-7 px-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            All
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="divide-y divide-border/70">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
              <div className="w-9 h-9 rounded-lg bg-muted shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-40 rounded bg-muted" />
                <div className="h-2.5 w-28 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ) : !pedigrees || pedigrees.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <div className="w-11 h-11 rounded-xl bg-muted border border-border text-primary flex items-center justify-center mx-auto mb-3">
            <MiniPedigreeGlyph hasNodes={false} />
          </div>
          <p className="text-sm font-medium text-foreground">Start your first clinical pedigree</p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Create a blank pedigree chart or import an existing <code className="font-mono">.ped</code>,{" "}
            <code className="font-mono">.csv</code>, or signed <code className="font-mono">.ppro</code> file.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onNewPedigree}
              className="h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-primary/90 transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Pedigree
            </button>
            <ImportDialog>
              <button
                type="button"
                className="h-8 px-3 rounded-lg border border-border bg-card text-foreground text-xs font-medium inline-flex items-center gap-1.5 hover:bg-muted transition-[transform,background-color] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
                Import File
              </button>
            </ImportDialog>
          </div>
        </div>
      ) : visiblePedigrees.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">
          No pedigrees match &ldquo;{filter}&rdquo;.
        </div>
      ) : (
        <div className="divide-y divide-border/70">
          {visiblePedigrees.map((p) => {
            const linkedPatient = p.patient_id !== null ? patientsById.get(p.patient_id) : undefined;
            return (
              <Link
                key={p.id}
                href={`/pedigrees/${p.id}`}
                data-testid={`recent-pedigree-${p.id}`}
                onClick={() => onOpenPedigree(p.id, p.title)}
                className="px-4 py-3 flex items-center gap-3.5 hover:bg-muted transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <div className="w-9 h-9 rounded-lg bg-muted/60 border border-border text-foreground/80 flex items-center justify-center shrink-0">
                  <MiniPedigreeGlyph hasNodes={p.node_count > 0} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground truncate">{p.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 flex items-center flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                    {linkedPatient && (
                      <>
                        <span className="font-medium text-foreground/80 truncate max-w-[160px]">
                          {formatPatientName(linkedPatient)}
                        </span>
                        <span aria-hidden="true" className="opacity-45">
                          ·
                        </span>
                      </>
                    )}
                    <span>
                      {p.node_count} {p.node_count === 1 ? "individual" : "individuals"}
                    </span>
                    {p.version_count > 0 && (
                      <>
                        <span aria-hidden="true" className="opacity-45">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <GitBranch className="w-3 h-3 opacity-75" aria-hidden="true" />v{p.version_count}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="opacity-45">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1" title={formatExactTimestamp(p.updated_at)}>
                      <Clock className="w-3 h-3 opacity-75" aria-hidden="true" />
                      {formatRelativeTime(p.updated_at)}
                    </span>
                  </div>
                </div>

                <ChevronRight
                  className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 transition-[transform,color] duration-150 shrink-0"
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
