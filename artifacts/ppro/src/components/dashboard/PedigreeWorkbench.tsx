import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { ChevronRight, Plus, Upload } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { ImportDialog } from "@/components/ImportDialog";
import { PedigreeRow } from "@/components/dashboard/PedigreeRow";
import { SelectedPedigree } from "@/components/dashboard/SelectedPedigree";
import { MiniPedigreeGlyph } from "@/components/dashboard/glyphs";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { findRecentPedigrees } from "@/lib/dashboard-utils";

const MAX_ROWS = 8;
/** Below this width there is no room for a readable chart beside the list. */
const PREVIEW_QUERY = "(min-width: 1024px)";

const LINK_FILTERS = [
  { id: "all", label: "All" },
  { id: "linked", label: "With patient" },
  { id: "unlinked", label: "No patient" },
] as const;
type LinkFilter = (typeof LINK_FILTERS)[number]["id"];

interface LinkTabsProps {
  counts: Record<LinkFilter, number>;
  value: LinkFilter;
  onChange: (value: LinkFilter) => void;
}

interface PedigreeWorkbenchProps {
  pedigrees: PedigreeSummary[] | undefined;
  patientsById: Map<number, Patient>;
  isLoading: boolean;
  onOpenPedigree: (id: number, title: string) => void;
  onNewPedigree: () => void;
  /** Cards that fill the space under each column. On narrow screens they follow the list. */
  belowList: ReactNode;
  belowPreview: ReactNode;
}

/** The list of recent pedigrees and, on wide screens, a preview of the selected one. */
export function PedigreeWorkbench({
  pedigrees,
  patientsById,
  isLoading,
  onOpenPedigree,
  onNewPedigree,
  belowList,
  belowPreview,
}: PedigreeWorkbenchProps) {
  const [filter, setFilter] = useState<LinkFilter>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const hasPreview = useMediaQuery(PREVIEW_QUERY);

  const groups = useMemo(() => {
    const all = findRecentPedigrees(pedigrees ?? [], "", patientsById);
    return {
      all,
      linked: all.filter((p) => p.patient_id !== null),
      unlinked: all.filter((p) => p.patient_id === null),
    };
  }, [pedigrees, patientsById]);
  const visible = groups[filter].slice(0, MAX_ROWS);
  const selected = hasPreview ? (visible.find((p) => p.id === selectedId) ?? visible[0]) : undefined;
  // Depends on all pedigrees, not the open tab, so the page does not jump when a tab is empty.
  const twoColumns = hasPreview && groups.all.length > 0;
  const patientOf = (p: PedigreeSummary) => (p.patient_id === null ? undefined : patientsById.get(p.patient_id));

  return (
    <div className={twoColumns ? "grid grid-cols-[minmax(280px,5fr)_minmax(0,8fr)] gap-4 items-start" : "space-y-4"}>
      <div className="min-w-0 space-y-3">
        {groups.all.length > 0 && (
          <LinkTabs
            counts={{ all: groups.all.length, linked: groups.linked.length, unlinked: groups.unlinked.length }}
            value={filter}
            onChange={setFilter}
          />
        )}
        <div className="rounded-2xl border border-border bg-muted dark:bg-background p-1">
          <h2 className="sr-only">Recent pedigrees</h2>
          {isLoading ? (
            <LoadingRows />
          ) : groups.all.length === 0 ? (
            <NoPedigrees onNewPedigree={onNewPedigree} />
          ) : visible.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {filter === "linked" ? "No pedigree is linked to a patient yet." : "Every pedigree has a linked patient."}
            </p>
          ) : (
            visible.map((p) => (
              <PedigreeRow
                key={p.id}
                pedigree={p}
                patient={patientOf(p)}
                selected={p.id === selected?.id}
                onSelect={hasPreview ? () => setSelectedId(p.id) : undefined}
                onOpen={() => onOpenPedigree(p.id, p.title)}
              />
            ))
          )}
        </div>
        {groups[filter].length > MAX_ROWS && (
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link href="/pedigrees">
              View all pedigrees
              <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        )}
        {belowList}
      </div>

      <div className="min-w-0 space-y-3">
        {selected && (
          <SelectedPedigree
            pedigree={selected}
            patient={patientOf(selected)}
            onOpen={() => onOpenPedigree(selected.id, selected.title)}
          />
        )}
        {belowPreview}
      </div>
    </div>
  );
}

function LinkTabs({ counts, value, onChange }: LinkTabsProps) {
  return (
    <div
      role="group"
      aria-label="Filter by patient"
      className="p-1 rounded-full border border-border bg-muted dark:bg-background flex"
    >
      {LINK_FILTERS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          onClick={() => onChange(id)}
          className={`flex-1 h-8 px-2 rounded-full border text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            id === value
              ? "bg-card border-border text-foreground surface-raised"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {label}{" "}
          <span className={`tabular-nums ${id === value ? "text-primary" : "text-muted-foreground"}`}>
            {counts[id]}
          </span>
        </button>
      ))}
    </div>
  );
}

function LoadingRows() {
  return (
    <div className="divide-y divide-border/70">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
          <div className="w-9 h-9 rounded-full bg-foreground/10 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-40 rounded bg-foreground/10" />
            <div className="h-2.5 w-28 rounded bg-foreground/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NoPedigrees({ onNewPedigree }: { onNewPedigree: () => void }) {
  return (
    <div className="px-6 py-10 text-center">
      <div className="w-11 h-11 rounded-full bg-card border border-border text-foreground flex items-center justify-center mx-auto mb-3">
        <MiniPedigreeGlyph hasNodes={false} />
      </div>
      <p className="text-sm font-medium text-foreground">Start your first clinical pedigree</p>
      <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
        Create a blank pedigree chart or import an existing <code className="font-mono">.ped</code>,{" "}
        <code className="font-mono">.csv</code>, or signed <code className="font-mono">.ppro</code> file.
      </p>
      <div className="mt-4 flex items-center justify-center gap-2">
        <Button size="sm" onClick={onNewPedigree}>
          <Plus aria-hidden="true" />
          New Pedigree
        </Button>
        <ImportDialog>
          <Button variant="outline" size="sm">
            <Upload aria-hidden="true" />
            Import File
          </Button>
        </ImportDialog>
      </div>
    </div>
  );
}
