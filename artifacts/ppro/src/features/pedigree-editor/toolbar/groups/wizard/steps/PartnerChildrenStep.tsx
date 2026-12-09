import { AffectedCountRow } from "./AffectedCountRow";
import { NumberInput } from "./NumberInput";
import { SexSelect } from "./SexSelect";
import type { WizardStepsConfig } from "./types";

/** Step 2: the proband's partner (if any) and the proband's children. */
export function PartnerChildrenStep({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-2 duration-150">
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-foreground">Step 2: Partner & Children</h3>
        <p className="text-xs text-muted-foreground">Configure the Proband's partner/spouse and children.</p>
      </div>

      <div className="p-4 rounded-xl border border-border bg-card space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="has_partner"
              checked={config.hasPartner}
              onChange={(e) => config.setHasPartner(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-4 w-4"
            />
            <label htmlFor="has_partner" className="text-xs font-bold text-foreground select-none cursor-pointer">
              Proband is Married or Has a Partner
            </label>
          </div>
        </div>

        {config.hasPartner && <PartnerFields config={config} />}
      </div>
    </div>
  );
}

function PartnerFields({ config }: { config: WizardStepsConfig }) {
  return (
    <div className="space-y-5 pl-6 pt-4 border-t border-border/40 animate-in fade-in duration-200">
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block font-semibold">Spouse Biological Sex</label>
        <SexSelect value={config.partnerSex} onChange={config.setPartnerSex} />
      </div>

      <div className="space-y-4">
        <div className="p-4 rounded-xl border border-border bg-slate-50/50 dark:bg-slate-900/20 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-foreground">Sons</div>
              <div className="text-[10px] text-muted-foreground leading-normal">Number of biological sons</div>
            </div>
            <NumberInput value={config.sons} onChange={config.setSons} />
          </div>
          {config.sons > 0 && (
            <AffectedCountRow
              title="Clinically Affected Sons"
              hint="How many biological sons are affected?"
              value={config.affectedSonsCount}
              max={config.sons}
              onChange={config.setAffectedSonsCount}
            />
          )}
        </div>

        <div className="p-4 rounded-xl border border-border bg-slate-50/50 dark:bg-slate-900/20 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-foreground">Daughters</div>
              <div className="text-[10px] text-muted-foreground leading-normal">Number of biological daughters</div>
            </div>
            <NumberInput value={config.daughters} onChange={config.setDaughters} />
          </div>
          {config.daughters > 0 && (
            <AffectedCountRow
              title="Clinically Affected Daughters"
              hint="How many biological daughters are affected?"
              value={config.affectedDaughtersCount}
              max={config.daughters}
              onChange={config.setAffectedDaughtersCount}
            />
          )}
        </div>
      </div>
    </div>
  );
}
