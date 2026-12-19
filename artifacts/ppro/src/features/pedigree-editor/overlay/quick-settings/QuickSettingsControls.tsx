import { useId } from "react";

export function QuickSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "px",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-muted-foreground font-medium">
          {label}
        </label>
        <span className="font-mono text-[11px] font-semibold text-foreground tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[10px] text-muted-foreground tabular-nums">
          {min}
          {unit}
        </span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 h-1.5 accent-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
        />
        <span className="text-[10px] text-muted-foreground tabular-nums">
          {max}
          {unit}
        </span>
      </div>
    </div>
  );
}

export function QuickToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-0.5 cursor-pointer select-none">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] ${
          checked ? "bg-primary border-primary" : "bg-muted border-border"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-card transition-transform duration-150 ${
            checked ? "translate-x-4" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

export function QuickColorPicker({
  label,
  value,
  fallback,
  onChange,
  onClear,
}: {
  label: string;
  value: string;
  fallback: string;
  onChange: (hex: string) => void;
  onClear?: () => void;
}) {
  const id = useId();
  const displayHex = value || fallback;
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <div className="flex items-center justify-between gap-1">
        <label htmlFor={id} className="text-[11px] font-medium text-muted-foreground truncate" title={label}>
          {label}
        </label>
        {onClear && value && (
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
          >
            Auto
          </button>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <span
          className="relative w-6 h-6 rounded-md overflow-hidden flex-shrink-0 border border-border cursor-pointer focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-card"
          style={{ background: displayHex }}
        >
          <input
            id={id}
            type="color"
            aria-label={label}
            value={displayHex.startsWith("#") ? displayHex : fallback}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </span>
        <span className="text-[11px] font-mono text-muted-foreground uppercase truncate tabular-nums">
          {value ? value.toUpperCase() : "Auto"}
        </span>
      </div>
    </div>
  );
}

export function QuickSegmented<T extends string>({
  label,
  options,
  value,
  columns = options.length,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  /** Use fewer columns than options when the labels are too long for one row. */
  columns?: number;
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground block">{label}</span>
      <div
        className="grid gap-1 p-0.5 rounded-2xl *:rounded-full! bg-muted border border-border"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={active}
              className={`px-2 py-1 rounded-full text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.96] truncate ${
                active
                  ? "bg-card text-foreground border border-border/80"
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
