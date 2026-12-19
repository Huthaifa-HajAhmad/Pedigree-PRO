import type { Patient, PedigreeSummary } from "@workspace/api-client-react";
import { ArrowUpRight, Dna } from "lucide-react";
import { useMemo } from "react";
import { Link } from "wouter";
import { FamilyFacts } from "@/components/dashboard/FamilyFacts";
import { PedigreeIssues } from "@/components/dashboard/PedigreeIssues";
import { PreviewMetrics } from "@/components/dashboard/PreviewMetrics";
import { Button } from "@/components/ui/button";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import { usePedigreeOverview } from "@/hooks/use-pedigree-overview";
import { formatPatientName } from "@/lib/dashboard-utils";
import type { PedigreeOverview } from "@/lib/pedigree-overview";
import { validatePedigree } from "@/lib/validate-pedigree";

interface SelectedPedigreeProps {
  pedigree: PedigreeSummary;
  patient: Patient | undefined;
  onOpen: () => void;
}

export function SelectedPedigree({ pedigree, patient, onOpen }: SelectedPedigreeProps) {
  const { overview, isError, refetch } = usePedigreeOverview(pedigree.id);
  const family = overview && overview.people.length > 0 ? overview : null;
  const issues = useMemo(() => (family ? validatePedigree(family.canvas).issues : null), [family]);

  return (
    <section data-testid="pedigree-preview" aria-label="Selected pedigree" className="@container min-w-0 space-y-3">
      <div className="rounded-2xl border border-border bg-card surface-raised p-2 pt-0">
        <PreviewHeader pedigree={pedigree} patient={patient} onOpen={onOpen} />
        <div className={family ? "grid @3xl:grid-cols-[minmax(0,1fr)_220px] gap-2" : undefined}>
          <div className="h-80 rounded-xl border border-border bg-muted overflow-hidden flex">
            {family ? (
              <FamilyChart title={pedigree.title} family={family} />
            ) : isError ? (
              <LoadError onRetry={() => refetch()} />
            ) : overview ? (
              <p className="m-auto px-6 text-sm text-muted-foreground text-center">
                No one in this pedigree yet. Open it to add the first person.
              </p>
            ) : (
              <div className="flex-1 animate-pulse" aria-label="Loading family chart" />
            )}
          </div>
          {family && <FamilyFacts generations={family.generations} proband={family.proband} />}
        </div>
      </div>

      <PreviewMetrics pedigree={pedigree} family={family} issues={issues} />

      {family && issues && (
        <div className="rounded-2xl border border-border bg-card surface-raised">
          <h3 className="px-4 pt-3.5 pb-2.5 text-sm font-semibold text-foreground">Structure checks</h3>
          <PedigreeIssues issues={issues} nodes={family.canvas.nodes} autoLabels={family.autoLabels} />
        </div>
      )}
    </section>
  );
}

function PreviewHeader({ pedigree, patient, onOpen }: SelectedPedigreeProps) {
  return (
    <div className="min-h-14 py-2 pl-2.5 pr-1 flex items-center gap-2.5">
      <Dna className="w-4 h-4 text-muted-foreground shrink-0" aria-hidden="true" />
      <div className="flex-1 min-w-0 @xl:flex items-baseline gap-2.5">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground truncate">{pedigree.title}</h2>
        <p className="min-w-0 text-[13px] text-muted-foreground truncate">
          {patient ? (
            <Link
              href={`/patients/${patient.id}`}
              className="rounded hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {formatPatientName(patient)}
            </Link>
          ) : (
            "No linked patient"
          )}
        </p>
      </div>
      {pedigree.version_count > 0 && (
        <span className="px-2 py-0.5 shrink-0 rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums">
          v{pedigree.version_count}
        </span>
      )}
      <Button asChild variant="outline" size="sm" className="shrink-0">
        <Link href={`/pedigrees/${pedigree.id}`} onClick={onOpen}>
          Open pedigree
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

function FamilyChart({ title, family }: { title: string; family: PedigreeOverview }) {
  // The drawing is a picture here: `inert` keeps keyboard focus and clicks out of it.
  return (
    <div role="img" aria-label={`Family chart of ${title}`} className="flex-1 min-w-0 flex">
      <div inert className="flex-1 min-w-0 flex">
        <ReadOnlyCanvas compact canvas={family.canvas} showAutoLabels autoLabels={family.autoLabels} />
      </div>
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="m-auto px-6 text-center text-sm text-muted-foreground">
      <p>Could not load this family chart. Nothing was changed.</p>
      <Button variant="outline" size="sm" onClick={onRetry} className="mt-3">
        Try again
      </Button>
    </div>
  );
}
