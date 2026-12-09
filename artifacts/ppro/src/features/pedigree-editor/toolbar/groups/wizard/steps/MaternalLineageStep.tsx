import { RelativeCountCard } from "./RelativeCountCard";
import type { WizardStepsConfig } from "./types";

/** Step 5 (three generations only): the maternal lineage (the mother's side). */
export function MaternalLineageStep({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-150">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-foreground">Step 5: Maternal Lineage</h3>
        <p className="text-xs text-muted-foreground">Configure the maternal lineage (Mother's side) of the family.</p>
      </div>

      <div className="space-y-4">
        <div className="p-4 rounded-xl border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                id="inc_maternal"
                checked={config.includeMaternal}
                onChange={(e) => config.setIncludeMaternal(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary h-4 w-4"
              />
              <label htmlFor="inc_maternal" className="text-xs font-bold text-foreground select-none cursor-pointer">
                Include Maternal Lineage (Mother's side)
              </label>
            </div>
          </div>

          <div className="space-y-3.5 pl-6 pt-3 border-t border-border/40 animate-in fade-in duration-200">
            <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none font-semibold">
              <input type="checkbox" checked={config.affectedMother} onChange={(e) => config.setAffectedMother(e.target.checked)} className="rounded border-border h-4 w-4" />
              <span>Mark Mother as Clinically Affected</span>
            </label>

            {config.includeMaternal && <MaternalRelatives config={config} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function MaternalRelatives({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/40 animate-in fade-in duration-200">
      <span className="text-xs font-bold text-foreground block">Maternal Grandparents Affected Status</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedMaternalGF} onChange={(e) => config.setAffectedMaternalGF(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Mat. Grandfather</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedMaternalGM} onChange={(e) => config.setAffectedMaternalGM(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Mat. Grandmother</span>
        </label>
      </div>

      <div className="space-y-4 pt-3 border-t border-border/40">
        <RelativeCountCard
          title="Mother's Brothers (Uncles)"
          hint="Number of maternal uncles"
          count={config.maternalUncles}
          onCountChange={config.setMaternalUncles}
          affectedTitle="Affected Maternal Uncles"
          affectedHint="How many maternal uncles are affected?"
          affected={config.affectedMaternalUnclesCount}
          onAffectedChange={config.setAffectedMaternalUnclesCount}
        />
        <RelativeCountCard
          title="Mother's Sisters (Aunts)"
          hint="Number of maternal aunts"
          count={config.maternalAunts}
          onCountChange={config.setMaternalAunts}
          affectedTitle="Affected Maternal Aunts"
          affectedHint="How many maternal aunts are affected?"
          affected={config.affectedMaternalAuntsCount}
          onAffectedChange={config.setAffectedMaternalAuntsCount}
        />
      </div>
    </div>
  );
}
