import type { ReactNode } from "react";

/** A titled box that groups related settings. */
export function ConfigGroup({ title, spacing, children }: { title: string; spacing: string; children: ReactNode }) {
  return (
    <div className={`p-3 rounded-lg border border-border/50 bg-card/50 ${spacing} shadow-xs animate-in fade-in duration-200`}>
      <div className="text-[10px] font-bold text-foreground/80 uppercase tracking-wider flex items-center gap-1.5 border-b border-border/40 pb-1.5 mb-1">
        {title}
      </div>
      {children}
    </div>
  );
}

/** A range slider with its current value and a Reset link that appears when the value is not the default. */
export function SliderSetting({ label, wrapperClass, value, defaultValue, min, max, step, onChange, onReset }: {
  label: string;
  wrapperClass: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  return (
    <div className={wrapperClass}>
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">{label}</span>
          {value !== defaultValue && (
            <button
              type="button"
              onClick={onReset}
              className="text-[9px] text-primary hover:text-primary-foreground hover:bg-primary/20 px-1 rounded transition-colors"
              title={`Reset to ${defaultValue}px`}
            >
              Reset
            </button>
          )}
        </div>
        <span className="font-mono text-foreground tabular-nums">{value}px</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer border-none outline-none focus-visible:ring-1 focus-visible:ring-primary"
      />
    </div>
  );
}

/** A colour setting with a black swatch and a custom colour picker. */
export function ColorSwatchSetting({ title, blackLabel, value, onChange }: {
  title: string;
  blackLabel: string;
  value: string | undefined;
  onChange: (color: string) => void;
}) {
  return (
    <div className="space-y-2.5 pt-1.5 pb-1">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold block">{title}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange("#000000")}
          className="w-6 h-6 rounded-full border border-border/50 flex-shrink-0 transition-all hover:scale-110"
          style={{
            background: "#000000",
            outline: (!value || value === "#000000") ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            outlineOffset: 2,
          }}
          aria-label={blackLabel}
          title="Black"
        />
        <label
          className="relative w-6 h-6 rounded-full overflow-hidden flex-shrink-0 transition-all hover:scale-110 cursor-pointer"
          style={{
            boxShadow: "0 0 0 1px hsl(var(--border)/0.3)",
            background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)",
            outline: (value && value !== "#000000") ? "2px solid hsl(var(--primary))" : "2px solid transparent",
            outlineOffset: 2,
          }}
          title="Custom color"
        >
          <input
            type="color"
            value={value?.startsWith("hsl(") ? "#000000" : (value ?? "#000000")}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}
