/** A labelled spacing slider. A Reset link appears when the value differs from the default. */
export function GapSlider({
  label, value, defaultValue, min, max, step, className, onChange,
}: {
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  className: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-foreground font-medium">{label}</span>
          {value !== defaultValue && (
            <button
              type="button"
              onClick={() => onChange(defaultValue)}
              className="text-[9px] text-primary hover:bg-primary/10 px-1 rounded transition-colors"
              title={`Reset to ${defaultValue}px`}
            >
              Reset
            </button>
          )}
        </div>
        <span className="font-mono text-muted-foreground text-[11px] tabular-nums">{value}px</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer h-1 bg-secondary rounded-lg appearance-none outline-none focus-visible:ring-1 focus-visible:ring-primary"
      />
    </div>
  );
}
