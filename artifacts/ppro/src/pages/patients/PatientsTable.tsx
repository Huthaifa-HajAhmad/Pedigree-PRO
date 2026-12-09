// The patient table: sortable headings, then the rows, or the loading, error and empty states.
import { Activity } from "lucide-react";
import type { Patient } from "@workspace/api-client-react";
import { TableSkeleton } from "@/components/shared/Skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { SortIndicator } from "@/components/shared/SortIndicator";
import { PatientRow } from "@/pages/patients/PatientRow";
import type { usePatientList } from "@/pages/patients/usePatientList";

interface PatientsTableProps {
  list: ReturnType<typeof usePatientList>;
  onEdit: (patient: Patient) => void;
  onDelete: (id: number, name: string) => void;
}

export function PatientsTable({ list, onEdit, onDelete }: PatientsTableProps) {
  const { sortField, sortDir, toggleSort, sortedPatients, isLoading, isError, refetch } = list;

  return (
    <div className="border border-border rounded overflow-hidden bg-card">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 border-b border-border text-xs text-muted-foreground uppercase tracking-widest">
        <button type="button" onClick={() => toggleSort("name")} className="col-span-2 flex items-center gap-1 hover:text-foreground transition-colors">Name<SortIndicator active={sortField === "name"} dir={sortDir} /></button>
        <div>Sex / Age</div>
        <div>Ancestry</div>
        <div>Actions</div>
      </div>
      <div className="divide-y divide-border">
        {isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : isError ? (
          <QueryErrorState title="Could not load patients" onRetry={() => refetch()} />
        ) : sortedPatients.length === 0 ? (
          <EmptyState icon={Activity} title="No patients found" description="Create your first patient record." />
        ) : (
          sortedPatients.map((p) => (
            <PatientRow key={p.id} patient={p} onEdit={onEdit} onDelete={onDelete} />
          ))
        )}
      </div>
    </div>
  );
}
