import { RelativeCountCard } from "./RelativeCountCard";
import type { WizardStepsConfig } from "./types";

/** Three-generation step 4 content: the paternal lineage (the father's side). */
export function PaternalLineage({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/60">
      <div className="p-4 rounded-xl border border-border bg-card space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <input
              type="checkbox"
              id="inc_paternal"
              checked={config.includePaternal}
              onChange={(e) => config.setIncludePaternal(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4"
            />
            <label htmlFor="inc_paternal" className="text-xs font-bold text-foreground select-none cursor-pointer">
              Include Paternal Lineage (Father's side)
            </label>
          </div>
        </div>

        <div className="space-y-3.5 pl-6 pt-3 border-t border-border/40 animate-in fade-in duration-200">
          <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none font-semibold">
            <input type="checkbox" checked={config.affectedFather} onChange={(e) => config.setAffectedFather(e.target.checked)} className="rounded border-border h-4 w-4" />
            <span>Mark Father as Clinically Affected</span>
          </label>

          {config.includePaternal && <PaternalRelatives config={config} />}
        </div>
      </div>
    </div>
  );
}

function PaternalRelatives({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/40 animate-in fade-in duration-200">
      <span className="text-xs font-bold text-foreground block">Paternal Grandparents Affected Status</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedPaternalGF} onChange={(e) => config.setAffectedPaternalGF(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Pat. Grandfather</span>
        </label>
        <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none">
          <input type="checkbox" checked={config.affectedPaternalGM} onChange={(e) => config.setAffectedPaternalGM(e.target.checked)} className="rounded border-border h-4 w-4" />
          <span>Pat. Grandmother</span>
        </label>
      </div>

      <div className="space-y-4 pt-3 border-t border-border/40">
        <RelativeCountCard
          title="Father's Brothers (Uncles)"
          hint="Number of paternal uncles"
          count={config.paternalUncles}
          onCountChange={config.setPaternalUncles}
          affectedTitle="Affected Paternal Uncles"
          affectedHint="How many paternal uncles are affected?"
          affected={config.affectedPaternalUnclesCount}
          onAffectedChange={config.setAffectedPaternalUnclesCount}
        />
        <RelativeCountCard
          title="Father's Sisters (Aunts)"
          hint="Number of paternal aunts"
          count={config.paternalAunts}
          onCountChange={config.setPaternalAunts}
          affectedTitle="Affected Paternal Aunts"
          affectedHint="How many paternal aunts are affected?"
          affected={config.affectedPaternalAuntsCount}
          onAffectedChange={config.setAffectedPaternalAuntsCount}
        />
      </div>
    </div>
  );
}
