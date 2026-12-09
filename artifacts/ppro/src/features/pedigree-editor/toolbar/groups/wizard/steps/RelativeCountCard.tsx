import { AffectedCountRow } from "./AffectedCountRow";
import { NumberInput } from "./NumberInput";

/** Card for one kind of relative (uncles or aunts): how many there are, and how many are affected. */
export function RelativeCountCard({
  title,
  hint,
  count,
  onCountChange,
  affectedTitle,
  affectedHint,
  affected,
  onAffectedChange,
}: {
  title: string;
  hint: string;
  count: number;
  onCountChange: (v: number) => void;
  affectedTitle: string;
  affectedHint: string;
  affected: number;
  onAffectedChange: (v: number) => void;
}) {
  return (
    <div className="p-4 rounded-xl border border-border bg-slate-50/50 dark:bg-slate-900/20 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-foreground font-semibold">{title}</div>
          <div className="text-[10px] text-muted-foreground leading-normal">{hint}</div>
        </div>
        <NumberInput value={count} onChange={onCountChange} />
      </div>
      {count > 0 && (
        <AffectedCountRow
          title={affectedTitle}
          hint={affectedHint}
          value={affected}
          max={count}
          onChange={onAffectedChange}
        />
      )}
    </div>
  );
}
