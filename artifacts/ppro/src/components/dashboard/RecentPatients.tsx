import type { Patient } from "@workspace/api-client-react";
import { ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { PatientSexGlyph } from "@/components/dashboard/glyphs";
import { formatPatientName } from "@/lib/dashboard-utils";

interface RecentPatientsProps {
  patients: Patient[];
  totalCount: number;
  pedigreeCountByPatient: Map<number, number>;
}

export function RecentPatients({ patients, totalCount, pedigreeCountByPatient }: RecentPatientsProps) {
  if (patients.length === 0) return null;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="h-12 px-4 border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-foreground truncate">Patients</h2>
          <span className="text-[11px] font-medium text-muted-foreground border border-border bg-muted px-1.5 py-0.5 rounded-md tabular-nums">
            {totalCount}
          </span>
        </div>
        <Link
          href="/patients"
          className="h-7 px-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          All
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="divide-y divide-border/70">
        {patients.map((patient) => {
          const chartCount = pedigreeCountByPatient.get(patient.id) ?? 0;
          return (
            <Link
              key={patient.id}
              href={`/patients/${patient.id}`}
              className="px-4 py-2.5 flex items-center gap-3 hover:bg-muted transition-colors duration-150 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span className="w-7 h-7 rounded-lg bg-muted border border-border text-muted-foreground flex items-center justify-center shrink-0">
                <PatientSexGlyph sex={patient.sex} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-foreground truncate">{formatPatientName(patient)}</div>
                {patient.referral_reason && (
                  <div className="text-[11px] text-muted-foreground truncate mt-0.5">{patient.referral_reason}</div>
                )}
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums shrink-0">
                {chartCount} {chartCount === 1 ? "chart" : "charts"}
              </span>
              <ChevronRight
                className="w-3.5 h-3.5 text-muted-foreground/60 group-hover:text-foreground group-hover:translate-x-0.5 transition-[transform,color] duration-150 shrink-0"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
