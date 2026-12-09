// One row of the patient table: name, sex and age, ancestry, and the edit, view and delete buttons.
import { Link } from "wouter";
import { Eye, Pencil, Trash2 } from "lucide-react";
import type { Patient } from "@workspace/api-client-react";
import { calculateAgeFromDob } from "@/lib/utils";

function sexBadge(sex: string | null, showDot = false) {
  if (!sex) return showDot ? <><span className="inline-block w-2 h-2 rounded-full bg-gray-400 mr-1" />—</> : "—";
  const colorMap: Record<string, string> = { male: "bg-blue-400", female: "bg-pink-400", unknown: "bg-gray-400" };
  const classMap: Record<string, string> = { male: "text-blue-400", female: "text-pink-400", unknown: "text-gray-400" };
  return <span className={`capitalize ${classMap[sex] ?? "text-gray-400"}`}>
    {showDot && <span className={`inline-block w-2 h-2 rounded-full ${colorMap[sex] ?? "bg-gray-400"} mr-1`} />}{sex}
  </span>;
}

interface PatientRowProps {
  patient: Patient;
  onEdit: (patient: Patient) => void;
  onDelete: (id: number, name: string) => void;
}

export function PatientRow({ patient: p, onEdit, onDelete }: PatientRowProps) {
  return (
    <div data-testid={`row-patient-${p.id}`} className="grid grid-cols-2 md:grid-cols-5 gap-4 px-4 py-3 text-sm hover:bg-accent transition-colors items-center">
      <div className="col-span-2 font-medium">{p.last_name}, {p.first_name}</div>
      <div className="text-muted-foreground text-xs flex items-center gap-1.5">
        {sexBadge(p.sex, true)}
        <span className="text-muted-foreground/60" title={p.date_of_birth ?? undefined}>
          {(() => { const a = calculateAgeFromDob(p.date_of_birth); return a ? `${a}y` : "—"; })()}
        </span>
      </div>
      <div className="text-muted-foreground text-xs truncate" title={p.ethnicity ?? undefined}>
        {p.ethnicity || "—"}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          data-testid={`button-edit-patient-${p.id}`}
          onClick={() => onEdit(p)}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-border text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-colors"
          title="Edit patient"
          aria-label={`Edit patient ${p.first_name} ${p.last_name}`}
        >
          <Pencil className="w-3 h-3" />
          <span>Edit</span>
        </button>
        <Link
          href={`/patients/${p.id}`}
          data-testid={`button-view-patient-${p.id}`}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-border text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-colors"
          title="View patient details"
          aria-label={`View patient ${p.first_name} ${p.last_name}`}
        >
          <Eye className="w-3 h-3" />
          <span>View</span>
        </Link>
        <button
          type="button"
          data-testid={`button-delete-patient-${p.id}`}
          onClick={() => onDelete(p.id, `${p.first_name} ${p.last_name}`)}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md border border-border text-muted-foreground hover:border-destructive/40 hover:text-destructive hover:bg-destructive/5 transition-colors"
          title="Delete patient"
          aria-label={`Delete patient ${p.first_name} ${p.last_name}`}
        >
          <Trash2 className="w-3 h-3" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}
