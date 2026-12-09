import { SexSelect } from "./SexSelect";
import type { WizardStepsConfig } from "./types";

/** Step 1: the proband's sex and whether the proband is affected. */
export function ProbandStep({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-150">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-foreground">Step 1: Proband (Index Case)</h3>
        <p className="text-xs text-muted-foreground">We start with the Proband. Define the core traits of the index patient.</p>
      </div>

      <div className="p-4 rounded-xl border border-border bg-card space-y-4">
        <div className="grid grid-cols-1 gap-5">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">Proband Biological Sex</label>
            <SexSelect value={config.probandSex} onChange={config.setProbandSex} />
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              id="prob_aff"
              checked={config.probandAffected}
              onChange={(e) => config.setProbandAffected(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4"
            />
            <label htmlFor="prob_aff" className="text-xs font-bold text-foreground select-none cursor-pointer">
              Mark Proband as Clinically Affected
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
