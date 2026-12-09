import type { InheritanceMode, RiskResult } from "@/lib/risk-calculator";
import { MODES, TIER_COLORS } from "./risk-panel-constants";

/** The mode tabs shown above a focused person's risk figures. */
export function ResultModeTabs({ mode, onModeChange }: { mode: InheritanceMode; onModeChange: (m: InheritanceMode) => void }) {
  return (
    <div className="bg-muted/60 border border-border/60 rounded-lg p-1">
      <div className="grid grid-cols-4 gap-1">
        {MODES.map((m) => (
          <button
            type="button"
            key={m.id}
            onClick={() => onModeChange(m.id)}
            title={m.title}
            className={`py-1.5 rounded-md text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
              mode === m.id
                ? "bg-card text-primary shadow-xs border border-border/70"
                : "text-muted-foreground hover:text-foreground hover:bg-card/25"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One card per risk figure, with its bar coloured by tier. */
export function RiskEntryCards({ entries }: { entries: RiskResult["entries"] }) {
  return (
    <div className="space-y-2.5">
      {entries.map((e, i) => {
        const colors = TIER_COLORS[e.tier];
        return (
          <div key={`${e.label}-${i}`} className="bg-muted/30 border border-border/50 rounded-lg p-2.5">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-medium text-foreground leading-tight pr-2">{e.label}</span>
              <span className="text-xs font-bold flex-shrink-0 px-1.5 py-0.5 rounded bg-background border border-border/50" style={{ color: colors.text }}>
                {e.percent}
              </span>
            </div>
            <div className="h-2 rounded-full bg-border/60 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${Math.min(100, e.value * 100)}%`, background: colors.bar }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The basis notes, the optional math steps, and the confidence label. */
export function RiskBasisBox({ result }: { result: RiskResult }) {
  const confidenceLabel = result.confidence === "strong" ? "● model-based" : result.confidence === "inferred" ? "◐ inferred" : "○ assumed";
  const confidenceColor = result.confidence === "strong" ? "hsl(var(--primary))" : result.confidence === "inferred" ? "hsl(var(--warning))" : "hsl(var(--muted-foreground))";

  return (
    <div className="bg-muted/40 border border-border/50 rounded-lg p-3 space-y-1.5">
      <div className="text-xs font-medium text-foreground mb-2">Risk Basis</div>
      {result.basis.map((b, i) => (
        <p key={`${b.substring(0, 24)}-${i}`} className="text-xs text-muted-foreground leading-relaxed flex items-start gap-1.5">
          <span className="text-primary mt-0.5">•</span>
          <span>{b}</span>
        </p>
      ))}

      {result.mathSteps && result.mathSteps.length > 0 && (
        <details className="pt-2 mt-2 border-t border-border/40">
          <summary className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider cursor-pointer hover:text-foreground outline-none select-none">
            Calculation Math Steps
          </summary>
          <div className="mt-2 pl-2 border-l border-primary/30 space-y-1.5">
            {result.mathSteps.map((step, i) => (
              <p key={i} className="text-[11px] font-mono text-foreground/80 leading-normal bg-card/65 px-1.5 py-1 rounded border border-border/40">
                {step}
              </p>
            ))}
          </div>
        </details>
      )}

      <div className="pt-2 mt-2 border-t border-border/40">
        <p className="text-xs font-medium" style={{ color: confidenceColor }}>{confidenceLabel}</p>
      </div>
    </div>
  );
}
