import { AlertTriangle } from "lucide-react";
import type { InheritanceMode } from "@/lib/risk-calculator";
import type { PenetranceInput } from "@/lib/risk-penetrance";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { CARRIER_RATES, MODES } from "./risk-panel-constants";

/** The inheritance mode buttons at the top of the sidebar. */
export function ModeSelector({ mode, onModeChange }: { mode: InheritanceMode; onModeChange: (m: InheritanceMode) => void }) {
  return (
    <PanelSection title="Inheritance Mode">
      <div className="grid grid-cols-4 gap-1">
        {MODES.map((m) => (
          <button
            type="button"
            key={m.id}
            onClick={() => onModeChange(m.id)}
            title={m.title}
            className={`py-1 rounded-lg text-xs border transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
              mode === m.id
                ? "border-primary/60 text-primary bg-primary/5 hover:bg-primary/10"
                : "border-border/80 text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </PanelSection>
  );
}

/** Counts of the people on the canvas: total, affected, carriers and probands. */
export function FamilySummary({ summary }: { summary: { total: number; affected: number; carriers: number; proband: number } }) {
  return (
    <PanelSection title="Family Summary">
      <div className="grid grid-cols-2 gap-1.5">
        {([
          { label: "Total",    value: summary.total,    color: undefined  },
          { label: "Affected", value: summary.affected, color: "hsl(var(--destructive))"  },
          { label: "Carriers", value: summary.carriers, color: "hsl(var(--warning))"  },
          { label: "Proband",  value: summary.proband,  color: "hsl(var(--primary))"       },
        ] as const).map(({ label, value, color }) => (
          <div key={label} className="border border-border/80 rounded-lg p-2 text-center bg-card/50">
            <div className="text-xl font-bold" style={{ color: color ?? "inherit" }}>{value}</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">{label}</div>
          </div>
        ))}
      </div>
    </PanelSection>
  );
}

/** The carrier rate picker for autosomal recessive figures. A custom rate is entered as "1 in N". */
export function CarrierRateSettings({ carrierRate, setCarrierRate }: {
  carrierRate: number | undefined;
  setCarrierRate: (value: number | undefined) => void;
}) {
  return (
    <PanelSection title="Carrier Settings">
      <div className="space-y-1.5">
        <label htmlFor="carrier-rate-select" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          Population Carrier Rate
        </label>
        <select
          id="carrier-rate-select"
          value={carrierRate === undefined ? "" : CARRIER_RATES.some(r => Math.abs(r.value - carrierRate) < 0.0001) ? carrierRate : -1}
          onChange={(e) => {
            if (e.target.value === "") { setCarrierRate(undefined); return; }
            const val = parseFloat(e.target.value);
            if (val !== -1) {
              setCarrierRate(val);
            } else {
              setCarrierRate(1 / 100);
            }
          }}
          className="w-full text-xs bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-foreground outline-none hover:bg-accent/20 focus:border-muted-foreground/45 transition-all duration-200"
        >
          <option value="">Not specified</option>
          {CARRIER_RATES.map((r) => (
            <option key={r.label} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        {carrierRate !== undefined && !CARRIER_RATES.slice(0, 4).some(r => Math.abs(r.value - carrierRate) < 0.0001) && (
          <CustomRateInput carrierRate={carrierRate} setCarrierRate={setCarrierRate} />
        )}
      </div>
    </PanelSection>
  );
}

/** The denominator box for a custom carrier rate, entered as "1 in N". */
function CustomRateInput({ carrierRate, setCarrierRate }: {
  carrierRate: number;
  setCarrierRate: (value: number | undefined) => void;
}) {
  return (
    <div className="flex gap-2 items-center mt-1.5">
      <span className="text-xs text-muted-foreground flex-shrink-0">1 /</span>
      <input
        id="custom-carrier-rate-input"
        type="number"
        min="2"
        max="10000"
        value={Math.round(1 / carrierRate)}
        onChange={(e) => {
          const denom = parseInt(e.target.value);
          if (denom > 1) setCarrierRate(1 / denom);
        }}
        className="w-full text-xs bg-background border border-border/80 rounded-lg px-2.5 py-1 text-foreground outline-none focus:border-muted-foreground/45 transition-all duration-200"
      />
    </div>
  );
}

/** The penetrance input, with an error line when the entry is not a valid percentage. */
export function PenetranceSettings({ text, onTextChange, status }: {
  text: string;
  onTextChange: (next: string) => void;
  status: PenetranceInput["status"];
}) {
  return (
    <PanelSection title="Penetrance">
      <div className="space-y-1.5">
        <label htmlFor="penetrance-input" className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
          Penetrance (%)
        </label>
        <input
          id="penetrance-input"
          type="number"
          inputMode="decimal"
          min="1"
          max="100"
          step="any"
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          aria-invalid={status === "invalid"}
          aria-describedby="penetrance-help penetrance-error"
          className="w-full text-xs bg-background border border-border/80 rounded-lg px-2.5 py-1.5 text-foreground outline-none hover:bg-accent/20 focus:border-muted-foreground/45 transition-all duration-200"
        />
        <p id="penetrance-help" className="text-[10px] text-muted-foreground">Leave empty to assume full penetrance.</p>
        {status === "invalid" && (
          <p id="penetrance-error" role="alert" className="text-[10px]" style={{ color: "hsl(var(--destructive))" }}>
            Enter a penetrance from 1 to 100%. Until then, full penetrance is assumed.
          </p>
        )}
      </div>
    </PanelSection>
  );
}

/** The fixed notice at the foot of the sidebar: these figures are not a diagnosis. */
export function ClinicalDisclaimer() {
  return (
    <div className="bg-warning/5 border border-warning/20 rounded-lg p-3 space-y-1 mt-4 mx-3 mb-2">
      <div className="text-[10px] font-semibold text-warning uppercase tracking-wider flex items-center gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5" /> Clinical Disclaimer
      </div>
      <p className="text-[10px] text-muted-foreground leading-relaxed font-sans">
        This calculator uses simplified Mendelian models for educational and preliminary assessment purposes only. It is not a certified diagnostic tool and should not be used as a substitute for professional genetic counseling or clinical decision-making.
      </p>
    </div>
  );
}
