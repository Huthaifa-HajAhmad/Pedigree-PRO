import type { GenerationCount, ProbandSummary } from "@/lib/pedigree-overview";

interface FamilyFactsProps {
  generations: GenerationCount[];
  proband: ProbandSummary | null;
}

/** Two small panels beside the chart: people per generation, and the person the family was seen for. */
export function FamilyFacts({ generations, proband }: FamilyFactsProps) {
  return (
    <div className="grid grid-cols-2 @3xl:grid-cols-1 @3xl:grid-rows-[auto_1fr] gap-2">
      <div className="rounded-xl bg-muted px-3.5 py-3 min-w-0">
        <h3 className="text-xs text-muted-foreground">People by generation</h3>
        <GenerationBars generations={generations} />
      </div>
      <div className="rounded-xl border border-primary/40 px-3.5 py-3 min-w-0">
        <h3 className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
          Proband
        </h3>
        {proband ? (
          <ProbandDetails proband={proband} />
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">No one is marked as the proband yet.</p>
        )}
      </div>
    </div>
  );
}

function ProbandDetails({ proband }: { proband: ProbandSummary }) {
  return (
    <>
      <p className="mt-2 text-sm font-semibold text-foreground truncate">{proband.name}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{proband.facts.join(" · ")}</p>
      {proband.condition && (
        <p className="mt-2 text-xs text-foreground line-clamp-3" title={proband.condition}>
          {proband.condition}
        </p>
      )}
    </>
  );
}

function GenerationBars({ generations }: { generations: GenerationCount[] }) {
  const largest = Math.max(...generations.map((g) => g.total));
  return (
    <ul className="mt-2 space-y-1.5">
      {generations.map((g) => (
        <li key={g.name} className="flex items-center gap-2 text-xs">
          <span className="w-5 text-muted-foreground">{g.name}</span>
          <span className="flex-1 h-1.5 rounded-full bg-card overflow-hidden" aria-hidden="true">
            <span
              className="h-full flex rounded-full overflow-hidden bg-foreground/30"
              style={{ width: `${(g.total / largest) * 100}%` }}
            >
              <span className="bg-primary" style={{ width: `${(g.affected / g.total) * 100}%` }} />
            </span>
          </span>
          <span className="font-semibold text-foreground tabular-nums">
            {g.total}
            <span className="sr-only"> people, {g.affected} marked affected</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
