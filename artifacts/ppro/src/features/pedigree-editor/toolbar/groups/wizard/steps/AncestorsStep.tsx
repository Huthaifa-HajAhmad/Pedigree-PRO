import { PaternalLineage } from "./PaternalLineage";
import type { WizardStepsConfig } from "./types";

/** Step 4: the parents, and for three generations the paternal lineage. */
export function AncestorsStep({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-150">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-foreground">Step 4: Ancestors & {config.generations === 2 ? "Parents" : "Paternal Lineage"}</h3>
        <p className="text-xs text-muted-foreground">
          {config.generations === 2
            ? "Configure the biological parents of the Proband."
            : "Configure the paternal lineage (Father's side) of the family."}
        </p>
      </div>

      <GenerationChoice config={config} />

      {config.generations === 2 ? <ParentsStatus config={config} /> : <PaternalLineage config={config} />}
    </div>
  );
}

function GenerationChoice({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-muted-foreground block">Ancestral Generations</label>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => config.setGenerations(2)}
          className={`flex-1 py-3 px-4 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
            config.generations === 2
              ? "border-primary bg-primary/5 text-primary"
              : "border-border bg-card hover:bg-accent text-muted-foreground"
          }`}
        >
          <span className="text-sm font-bold">Parents Only</span>
          <span className="text-[10px] opacity-75">2 generations total</span>
        </button>

        <button
          type="button"
          onClick={() => config.setGenerations(3)}
          className={`flex-1 py-3 px-4 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${
            config.generations === 3
              ? "border-primary bg-primary/5 text-primary"
              : "border-border bg-card hover:bg-accent text-muted-foreground"
          }`}
        >
          <span className="text-sm font-bold">Parents & Grandparents</span>
          <span className="text-[10px] opacity-75">3 generations total</span>
        </button>
      </div>
    </div>
  );
}

function ParentsStatus({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="p-4 rounded-xl border border-border bg-card space-y-4">
      <span className="text-xs font-bold text-foreground block">Parents Affected Status</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/10 text-xs font-semibold text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedFather} onChange={(e) => config.setAffectedFather(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Mark Father as Affected</span>
        </label>
        <label className="flex items-center gap-2.5 p-3 rounded-lg border border-border/40 bg-muted/10 text-xs font-semibold text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedMother} onChange={(e) => config.setAffectedMother(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Mark Mother as Affected</span>
        </label>
      </div>
    </div>
  );
}
