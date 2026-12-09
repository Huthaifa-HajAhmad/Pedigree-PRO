import { AffectedCountRow } from "./AffectedCountRow";
import { NumberInput } from "./NumberInput";
import type { WizardStepsConfig } from "./types";

/** Step 3: the proband's brothers and sisters, and how many of each are affected. */
export function SiblingsStep({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-150">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-foreground">Step 3: Proband's Siblings</h3>
        <p className="text-xs text-muted-foreground">Specify biological brothers and sisters of the Proband.</p>
      </div>

      <div className="space-y-4">
        <div className="p-4 rounded-xl border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-foreground">Brothers</div>
              <div className="text-[10px] text-muted-foreground leading-normal">Count of biological brothers</div>
            </div>
            <NumberInput value={config.brothers} onChange={config.setBrothers} />
          </div>
          {config.brothers > 0 && (
            <AffectedCountRow
              title="Clinically Affected Brothers"
              hint="How many brothers are affected?"
              value={config.affectedBrothersCount}
              max={config.brothers}
              onChange={config.setAffectedBrothersCount}
            />
          )}
        </div>

        <div className="p-4 rounded-xl border border-border bg-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-foreground">Sisters</div>
              <div className="text-[10px] text-muted-foreground leading-normal">Count of biological sisters</div>
            </div>
            <NumberInput value={config.sisters} onChange={config.setSisters} />
          </div>
          {config.sisters > 0 && (
            <AffectedCountRow
              title="Clinically Affected Sisters"
              hint="How many sisters are affected?"
              value={config.affectedSistersCount}
              max={config.sisters}
              onChange={config.setAffectedSistersCount}
            />
          )}
        </div>
      </div>
    </div>
  );
}
