// The pedigree table: sortable headings, then the rows, or the loading, error and empty states.
import { Dna } from "lucide-react";
import { TableSkeleton } from "@/components/shared/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { SortIndicator } from "@/components/shared/SortIndicator";
import { PedigreeRow } from "@/pages/pedigrees/PedigreeRow";
import type { usePedigreeList } from "@/pages/pedigrees/usePedigreeList";

interface PedigreesTableProps {
  list: ReturnType<typeof usePedigreeList>;
  onOpen: (id: number, title: string) => void;
  onDelete: (id: number, title: string) => void;
}

export function PedigreesTable({ list, onOpen, onDelete }: PedigreesTableProps) {
  const { sortField, sortDir, toggleSort, sortedPedigrees, isLoading, isError, refetch } = list;

  return (
    <div className="border border-border rounded overflow-hidden bg-card">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 border-b border-border text-xs text-muted-foreground uppercase tracking-widest">
        <button type="button" onClick={() => toggleSort("title")} className="col-span-2 flex items-center gap-1 hover:text-foreground transition-colors">Title<SortIndicator active={sortField === "title"} dir={sortDir} /></button>
        <button type="button" onClick={() => toggleSort("patient")} className="flex items-center gap-1 hover:text-foreground transition-colors">Patient<SortIndicator active={sortField === "patient"} dir={sortDir} /></button>
        <button type="button" onClick={() => toggleSort("versions")} className="flex items-center gap-1 hover:text-foreground transition-colors">Versions<SortIndicator active={sortField === "versions"} dir={sortDir} /></button>
        <div className="text-center">Actions</div>
      </div>
      <div className="divide-y divide-border">
        {isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : isError ? (
          <QueryErrorState title="Could not load pedigrees" onRetry={() => refetch()} />
        ) : sortedPedigrees.length === 0 ? (
          <EmptyState icon={Dna} title="No pedigrees found" description="Create your first pedigree or import one." />
        ) : (
          sortedPedigrees.map((p) => (
            <PedigreeRow key={p.id} pedigree={p} onOpen={onOpen} onDelete={onDelete} />
          ))
        )}
      </div>
    </div>
  );
}
