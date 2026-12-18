import { useListPatients, useListPedigrees } from "@workspace/api-client-react";
import { Dna, Search, UserRound, type LucideIcon } from "lucide-react";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { useLocation } from "wouter";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { buildActivityLookupMaps, findRecentPedigrees, formatPatientName } from "@/lib/dashboard-utils";

const MAX_PER_KIND = 5;

interface SearchResult {
  key: string;
  href: string;
  title: string;
  kind: "Pedigree" | "Patient";
  icon: LucideIcon;
  pedigreeId?: number;
}

function useSearchResults(query: string): { results: SearchResult[]; isLoading: boolean } {
  const { data: pedigrees, isLoading: pedigreesLoading } = useListPedigrees();
  const { data: patients, isLoading: patientsLoading } = useListPatients();

  const results = useMemo(() => {
    const { patientsById } = buildActivityLookupMaps(undefined, patients);
    const needle = query.trim().toLowerCase();
    const pedigreeResults = findRecentPedigrees(pedigrees ?? [], query, patientsById).map((p): SearchResult => ({
      key: `pedigree-${p.id}`,
      href: `/pedigrees/${p.id}`,
      title: p.title,
      kind: "Pedigree",
      icon: Dna,
      pedigreeId: p.id,
    }));
    const patientResults = (patients ?? [])
      .filter((p) => formatPatientName(p).toLowerCase().includes(needle))
      .map((p): SearchResult => ({
        key: `patient-${p.id}`,
        href: `/patients/${p.id}`,
        title: formatPatientName(p),
        kind: "Patient",
        icon: UserRound,
      }));
    return [...pedigreeResults.slice(0, MAX_PER_KIND), ...patientResults.slice(0, MAX_PER_KIND)];
  }, [pedigrees, patients, query]);
  return { results, isLoading: pedigreesLoading || patientsLoading };
}

function emptyMessage(query: string, isLoading: boolean): string {
  if (isLoading) return "Loading…";
  if (!query.trim()) return "No pedigrees or patients yet.";
  return `No pedigrees or patients match “${query.trim()}”.`;
}

/** Search across pedigrees and patients. Mount it to open it; it calls `onClose` when done. */
export function QuickSearch({ onClose }: { onClose: () => void }) {
  const [, navigate] = useLocation();
  const { openTab } = usePedigreeTabs();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const { results, isLoading } = useSearchResults(query);
  // The list can get shorter while the search is open.
  const activeIndex = Math.min(highlighted, Math.max(0, results.length - 1));
  const optionId = (index: number) => `${listId}-${index}`;

  const open = (result: SearchResult) => {
    if (result.pedigreeId !== undefined) openTab(result.pedigreeId, result.title);
    onClose();
    navigate(result.href);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const active = results[activeIndex];
    if (!active) return;
    if (e.key === "Enter") {
      e.preventDefault();
      open(active);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setHighlighted((activeIndex + step + results.length) % results.length);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent hideCloseButton className="top-[18%] translate-y-0 gap-0 p-2">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">Find a pedigree or a patient by name.</DialogDescription>
        <div className="flex items-center gap-2.5 h-11 px-4 rounded-full bg-muted">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
          <input
            role="combobox"
            aria-label="Search pedigrees and patients"
            aria-expanded={results.length > 0}
            aria-controls={listId}
            aria-activedescendant={results.length > 0 ? optionId(activeIndex) : undefined}
            autoComplete="off"
            placeholder="Search pedigrees and patients"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlighted(0);
            }}
            onKeyDown={handleKeyDown}
            className="flex-1 min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        <div id={listId} role="listbox" aria-label="Results" className="pt-2 empty:hidden">
          {results.map((result, index) => (
            <div
              key={result.key}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              onMouseMove={() => setHighlighted(index)}
              onClick={() => open(result)}
              className="h-10 px-4 rounded-full flex items-center gap-3 text-sm cursor-pointer aria-selected:bg-muted"
            >
              <result.icon className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0 truncate font-medium text-foreground">{result.title}</span>
              <span className="text-xs text-muted-foreground">{result.kind}</span>
            </div>
          ))}
        </div>
        {results.length === 0 && (
          <p role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">
            {emptyMessage(query, isLoading)}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
