/** A small "−  value  +" counter. The buttons stop at `min` and `max`. */
export function NumberInput({
  value,
  onChange,
  min = 0,
  max = 5,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="w-7 h-7 rounded border border-border flex items-center justify-center hover:bg-accent disabled:opacity-30 transition-colors font-medium text-xs text-foreground"
      >
        -
      </button>
      <span className="w-5 text-center text-xs font-semibold text-foreground">{value}</span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="w-7 h-7 rounded border border-border flex items-center justify-center hover:bg-accent disabled:opacity-30 transition-colors font-medium text-xs text-foreground"
      >
        +
      </button>
    </div>
  );
}
