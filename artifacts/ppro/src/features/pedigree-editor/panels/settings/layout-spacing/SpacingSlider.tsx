type SpacingSliderProps = {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  showReset: boolean;
  resetTitle: string;
  onReset: () => void;
  onChange: (val: number) => void;
};

/** One labelled range slider with its current value and an optional Reset link. */
export function SpacingSlider({ label, value, unit, min, max, step, showReset, resetTitle, onReset, onChange }: SpacingSliderProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">{label}</span>
          {showReset && (
            <button
              type="button"
              onClick={onReset}
              className="text-[9px] text-primary hover:text-primary-foreground hover:bg-primary/20 px-1 rounded transition-colors"
              title={resetTitle}
            >
              Reset
            </button>
          )}
        </div>
        <span className="font-mono text-foreground tabular-nums">{value}{unit}</span>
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
