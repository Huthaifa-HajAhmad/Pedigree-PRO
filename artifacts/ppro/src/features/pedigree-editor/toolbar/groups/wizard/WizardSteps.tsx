import { ChevronsUpDown } from "lucide-react";

function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max = 5,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="w-7 h-7 rounded-full border border-border bg-card flex items-center justify-center hover:bg-muted disabled:opacity-30 transition-colors font-medium text-xs text-foreground cursor-pointer disabled:cursor-not-allowed"
      >
        -
      </button>
      <span className="w-5 text-center text-xs font-semibold text-foreground tabular-nums">{value}</span>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="w-7 h-7 rounded-md border border-border bg-card flex items-center justify-center hover:bg-muted disabled:opacity-30 transition-colors font-medium text-xs text-foreground cursor-pointer disabled:cursor-not-allowed"
      >
        +
      </button>
    </div>
  );
}

function CountWithAffectedSection({
  title,
  subtitle,
  count,
  onCountChange,
  affectedTitle,
  affectedSubtitle,
  affectedCount,
  onAffectedCountChange,
  inline = false,
}: {
  title: string;
  subtitle: string;
  count: number;
  onCountChange: (v: number) => void;
  affectedTitle: string;
  affectedSubtitle: string;
  affectedCount: number;
  onAffectedCountChange: (v: number) => void;
  inline?: boolean;
}) {
  return (
    <div
      className={
        inline ? "border-t border-border pt-3 space-y-3" : "rounded-xl border border-border bg-card p-4 space-y-3"
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-foreground">{title}</div>
          <div className="text-[11px] text-muted-foreground leading-snug">{subtitle}</div>
        </div>
        <NumberInput label={title} value={count} onChange={onCountChange} />
      </div>
      {count > 0 && (
        <div className="flex items-center justify-between gap-3 pl-3 pt-3 border-t border-border">
          <div>
            <div className="text-xs font-semibold text-primary">{affectedTitle}</div>
            <div className="text-[11px] text-muted-foreground leading-snug">{affectedSubtitle}</div>
          </div>
          <NumberInput label={affectedTitle} value={affectedCount} onChange={onAffectedCountChange} max={count} />
        </div>
      )}
    </div>
  );
}

export function WizardSteps({
  step,
  config,
}: {
  step: number;
  setStep?: (s: number) => void;
  config: {
    generations: 2 | 3;
    setGenerations: (v: 2 | 3) => void;
    includePaternal: boolean;
    setIncludePaternal: (v: boolean) => void;
    paternalUncles: number;
    setPaternalUncles: (v: number) => void;
    paternalAunts: number;
    setPaternalAunts: (v: number) => void;
    includeMaternal: boolean;
    setIncludeMaternal: (v: boolean) => void;
    maternalUncles: number;
    setMaternalUncles: (v: number) => void;
    maternalAunts: number;
    setMaternalAunts: (v: number) => void;
    probandSex: "male" | "female" | "unknown";
    setProbandSex: (v: "male" | "female" | "unknown") => void;
    probandAffected: boolean;
    setProbandAffected: (v: boolean) => void;
    brothers: number;
    setBrothers: (v: number) => void;
    sisters: number;
    setSisters: (v: number) => void;
    hasPartner: boolean;
    setHasPartner: (v: boolean) => void;
    partnerSex: "male" | "female" | "unknown";
    setPartnerSex: (v: "male" | "female" | "unknown") => void;
    sons: number;
    setSons: (v: number) => void;
    daughters: number;
    setDaughters: (v: number) => void;
    affectedFather: boolean;
    setAffectedFather: (v: boolean) => void;
    affectedMother: boolean;
    setAffectedMother: (v: boolean) => void;
    affectedPaternalGF: boolean;
    setAffectedPaternalGF: (v: boolean) => void;
    affectedPaternalGM: boolean;
    setAffectedPaternalGM: (v: boolean) => void;
    affectedMaternalGF: boolean;
    setAffectedMaternalGF: (v: boolean) => void;
    affectedMaternalGM: boolean;
    setAffectedMaternalGM: (v: boolean) => void;
    affectedBrothersCount: number;
    setAffectedBrothersCount: (v: number) => void;
    affectedSistersCount: number;
    setAffectedSistersCount: (v: number) => void;
    affectedPaternalUnclesCount: number;
    setAffectedPaternalUnclesCount: (v: number) => void;
    affectedPaternalAuntsCount: number;
    setAffectedPaternalAuntsCount: (v: number) => void;
    affectedMaternalUnclesCount: number;
    setAffectedMaternalUnclesCount: (v: number) => void;
    affectedMaternalAuntsCount: number;
    setAffectedMaternalAuntsCount: (v: number) => void;
    affectedSonsCount: number;
    setAffectedSonsCount: (v: number) => void;
    affectedDaughtersCount: number;
    setAffectedDaughtersCount: (v: number) => void;
  };
}) {
  return (
    <div className="flex-1 overflow-y-auto min-h-0 p-5 space-y-5">
      {/* Step 1: Proband Details */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">Step 1: Proband (Index Case)</h3>
            <p className="text-xs text-muted-foreground">
              Define the biological sex and clinical status of the proband.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="wizard-proband-sex" className="text-xs font-medium text-foreground block">
                Proband Biological Sex
              </label>
              <div className="relative">
                <select
                  id="wizard-proband-sex"
                  value={config.probandSex}
                  onChange={(e) => config.setProbandSex(e.target.value as "male" | "female" | "unknown")}
                  className="w-full bg-muted border border-border rounded-lg pl-3 pr-9 py-2 text-xs text-foreground outline-none focus:border-primary transition-colors appearance-none cursor-pointer font-medium"
                >
                  <option value="male">Male (Square)</option>
                  <option value="female">Female (Circle)</option>
                  <option value="unknown">Unknown (Diamond)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-muted-foreground">
                  <ChevronsUpDown className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <input
                type="checkbox"
                id="prob_aff"
                checked={config.probandAffected}
                onChange={(e) => config.setProbandAffected(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
              />
              <label htmlFor="prob_aff" className="text-xs font-medium text-foreground select-none cursor-pointer">
                Mark Proband as Clinically Affected
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Spouse & Offspring */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">Step 2: Partner &amp; Children</h3>
            <p className="text-xs text-muted-foreground">
              Configure the proband&apos;s partner and biological children.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card space-y-4">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                id="has_partner"
                checked={config.hasPartner}
                onChange={(e) => config.setHasPartner(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
              />
              <label htmlFor="has_partner" className="text-xs font-semibold text-foreground select-none cursor-pointer">
                Proband is Married or Has a Partner
              </label>
            </div>

            {config.hasPartner && (
              <div className="space-y-4 pt-3.5 border-t border-border">
                <div className="space-y-1.5">
                  <label htmlFor="wizard-partner-sex" className="text-xs font-medium text-foreground block">
                    Partner Biological Sex
                  </label>
                  <div className="relative">
                    <select
                      id="wizard-partner-sex"
                      value={config.partnerSex}
                      onChange={(e) => config.setPartnerSex(e.target.value as "male" | "female" | "unknown")}
                      className="w-full bg-muted border border-border rounded-lg pl-3 pr-9 py-2 text-xs text-foreground outline-none focus:border-primary transition-colors appearance-none cursor-pointer font-medium"
                    >
                      <option value="male">Male (Square)</option>
                      <option value="female">Female (Circle)</option>
                      <option value="unknown">Unknown (Diamond)</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-muted-foreground">
                      <ChevronsUpDown className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <CountWithAffectedSection
                    inline
                    title="Sons"
                    subtitle="Number of biological sons"
                    count={config.sons}
                    onCountChange={config.setSons}
                    affectedTitle="Clinically Affected Sons"
                    affectedSubtitle="How many biological sons are affected?"
                    affectedCount={config.affectedSonsCount}
                    onAffectedCountChange={config.setAffectedSonsCount}
                  />
                  <CountWithAffectedSection
                    inline
                    title="Daughters"
                    subtitle="Number of biological daughters"
                    count={config.daughters}
                    onCountChange={config.setDaughters}
                    affectedTitle="Clinically Affected Daughters"
                    affectedSubtitle="How many biological daughters are affected?"
                    affectedCount={config.affectedDaughtersCount}
                    onAffectedCountChange={config.setAffectedDaughtersCount}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Siblings */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">Step 3: Proband&apos;s Siblings</h3>
            <p className="text-xs text-muted-foreground">Specify biological brothers and sisters of the proband.</p>
          </div>

          <div className="space-y-3">
            <CountWithAffectedSection
              title="Brothers"
              subtitle="Count of biological brothers"
              count={config.brothers}
              onCountChange={config.setBrothers}
              affectedTitle="Clinically Affected Brothers"
              affectedSubtitle="How many brothers are affected?"
              affectedCount={config.affectedBrothersCount}
              onAffectedCountChange={config.setAffectedBrothersCount}
            />
            <CountWithAffectedSection
              title="Sisters"
              subtitle="Count of biological sisters"
              count={config.sisters}
              onCountChange={config.setSisters}
              affectedTitle="Clinically Affected Sisters"
              affectedSubtitle="How many sisters are affected?"
              affectedCount={config.affectedSistersCount}
              onAffectedCountChange={config.setAffectedSistersCount}
            />
          </div>
        </div>
      )}

      {/* Step 4: Ancestors & Lineage */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">
              Step 4: Ancestors &amp; {config.generations === 2 ? "Parents" : "Paternal Lineage"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {config.generations === 2
                ? "Configure the biological parents of the proband."
                : "Configure the paternal lineage (father's side) of the family."}
            </p>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-foreground block">Ancestral Generations</span>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => config.setGenerations(2)}
                className={`flex-1 py-2.5 px-3 rounded-lg border text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                  config.generations === 2
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border bg-card hover:bg-muted text-muted-foreground font-medium"
                }`}
              >
                <span className="font-semibold">Parents Only</span>
                <span className="text-[11px] opacity-80">2 generations</span>
              </button>

              <button
                type="button"
                onClick={() => config.setGenerations(3)}
                className={`flex-1 py-2.5 px-3 rounded-lg border text-xs flex flex-col items-center gap-0.5 transition-colors cursor-pointer ${
                  config.generations === 3
                    ? "border-primary bg-primary/10 text-primary font-semibold"
                    : "border-border bg-card hover:bg-muted text-muted-foreground font-medium"
                }`}
              >
                <span className="font-semibold">Parents &amp; Grandparents</span>
                <span className="text-[11px] opacity-80">3 generations</span>
              </button>
            </div>
          </div>

          {config.generations === 2 ? (
            <div className="p-4 rounded-xl border border-border bg-card space-y-3">
              <span className="text-xs font-semibold text-foreground block">Parents Affected Status</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-muted/40 text-xs font-medium text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.affectedFather}
                    onChange={(e) => config.setAffectedFather(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                  />
                  <span>Mark Father as Affected</span>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border bg-muted/40 text-xs font-medium text-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={config.affectedMother}
                    onChange={(e) => config.setAffectedMother(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                  />
                  <span>Mark Mother as Affected</span>
                </label>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-border bg-card space-y-4">
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  id="inc_paternal"
                  checked={config.includePaternal}
                  onChange={(e) => config.setIncludePaternal(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
                />
                <label
                  htmlFor="inc_paternal"
                  className="text-xs font-semibold text-foreground select-none cursor-pointer"
                >
                  Include Paternal Lineage (Father&apos;s side)
                </label>
              </div>

              <div className="space-y-3.5 pt-3 border-t border-border">
                <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none font-medium">
                  <input
                    type="checkbox"
                    checked={config.affectedFather}
                    onChange={(e) => config.setAffectedFather(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                  />
                  <span>Mark Father as Clinically Affected</span>
                </label>

                {config.includePaternal && (
                  <div className="space-y-3.5 pt-3 border-t border-border">
                    <span className="text-xs font-semibold text-foreground block">
                      Paternal Grandparents Affected Status
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={config.affectedPaternalGF}
                          onChange={(e) => config.setAffectedPaternalGF(e.target.checked)}
                          className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span>Pat. Grandfather</span>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={config.affectedPaternalGM}
                          onChange={(e) => config.setAffectedPaternalGM(e.target.checked)}
                          className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                        />
                        <span>Pat. Grandmother</span>
                      </label>
                    </div>

                    <div className="space-y-3">
                      <CountWithAffectedSection
                        inline
                        title="Father's Brothers (Uncles)"
                        subtitle="Number of paternal uncles"
                        count={config.paternalUncles}
                        onCountChange={config.setPaternalUncles}
                        affectedTitle="Affected Paternal Uncles"
                        affectedSubtitle="How many paternal uncles are affected?"
                        affectedCount={config.affectedPaternalUnclesCount}
                        onAffectedCountChange={config.setAffectedPaternalUnclesCount}
                      />
                      <CountWithAffectedSection
                        inline
                        title="Father's Sisters (Aunts)"
                        subtitle="Number of paternal aunts"
                        count={config.paternalAunts}
                        onCountChange={config.setPaternalAunts}
                        affectedTitle="Affected Paternal Aunts"
                        affectedSubtitle="How many paternal aunts are affected?"
                        affectedCount={config.affectedPaternalAuntsCount}
                        onAffectedCountChange={config.setAffectedPaternalAuntsCount}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 5: Maternal Lineage */}
      {step === 5 && config.generations === 3 && (
        <div className="space-y-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-foreground">Step 5: Maternal Lineage</h3>
            <p className="text-xs text-muted-foreground">
              Configure the maternal lineage (mother&apos;s side) of the family.
            </p>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card space-y-4">
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                id="inc_maternal"
                checked={config.includeMaternal}
                onChange={(e) => config.setIncludeMaternal(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary h-4 w-4 cursor-pointer"
              />
              <label
                htmlFor="inc_maternal"
                className="text-xs font-semibold text-foreground select-none cursor-pointer"
              >
                Include Maternal Lineage (Mother&apos;s side)
              </label>
            </div>

            <div className="space-y-3.5 pt-3 border-t border-border">
              <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none font-medium">
                <input
                  type="checkbox"
                  checked={config.affectedMother}
                  onChange={(e) => config.setAffectedMother(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                />
                <span>Mark Mother as Clinically Affected</span>
              </label>

              {config.includeMaternal && (
                <div className="space-y-3.5 pt-3 border-t border-border">
                  <span className="text-xs font-semibold text-foreground block">
                    Maternal Grandparents Affected Status
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={config.affectedMaternalGF}
                        onChange={(e) => config.setAffectedMaternalGF(e.target.checked)}
                        className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                      />
                      <span>Mat. Grandfather</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={config.affectedMaternalGM}
                        onChange={(e) => config.setAffectedMaternalGM(e.target.checked)}
                        className="rounded border-border text-primary focus:ring-primary h-4 w-4"
                      />
                      <span>Mat. Grandmother</span>
                    </label>
                  </div>

                  <div className="space-y-3">
                    <CountWithAffectedSection
                      inline
                      title="Mother's Brothers (Uncles)"
                      subtitle="Number of maternal uncles"
                      count={config.maternalUncles}
                      onCountChange={config.setMaternalUncles}
                      affectedTitle="Affected Maternal Uncles"
                      affectedSubtitle="How many maternal uncles are affected?"
                      affectedCount={config.affectedMaternalUnclesCount}
                      onAffectedCountChange={config.setAffectedMaternalUnclesCount}
                    />
                    <CountWithAffectedSection
                      inline
                      title="Mother's Sisters (Aunts)"
                      subtitle="Number of maternal aunts"
                      count={config.maternalAunts}
                      onCountChange={config.setMaternalAunts}
                      affectedTitle="Affected Maternal Aunts"
                      affectedSubtitle="How many maternal aunts are affected?"
                      affectedCount={config.affectedMaternalAuntsCount}
                      onAffectedCountChange={config.setAffectedMaternalAuntsCount}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
