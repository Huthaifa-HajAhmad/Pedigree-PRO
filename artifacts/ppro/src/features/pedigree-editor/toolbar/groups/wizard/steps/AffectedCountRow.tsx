import { NumberInput } from "./NumberInput";

/** The "how many are affected?" row shown under a count, once the count is above zero. */
export function AffectedCountRow({
  title,
  hint,
  value,
  max,
  onChange,
}: {
  title: string;
  hint: string;
  value: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center justify-between pl-4 pt-3 border-t border-border/40 animate-in fade-in duration-200">
      <div>
        <div className="text-xs font-bold text-foreground font-semibold text-primary">{title}</div>
        <div className="text-[10px] text-muted-foreground leading-normal">{hint}</div>
      </div>
      <NumberInput value={value} onChange={onChange} max={max} />
    </div>
  );
}
