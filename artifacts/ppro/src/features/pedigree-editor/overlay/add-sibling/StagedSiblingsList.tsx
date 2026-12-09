import type { SiblingEntry } from "./types";
import { sexLabelOf, traitLabelsOf } from "./staged-labels";

/** Short list of the new siblings in the sidebar: number, sex and traits for each one. */
export function StagedSiblingsList({ newSiblings }: { newSiblings: SiblingEntry[] }) {
  return (
    <div className="space-y-1.5 max-h-[220px] overflow-y-auto pl-4 pr-6 py-3.5 bg-muted/10 border border-border/40 p-2.5 rounded-lg shadow-inner">
      <span className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-widest block mb-1">Staged Siblings</span>
      <div className="space-y-1">
        {newSiblings.map((sb, idx) => {
          const traits = traitLabelsOf(sb);
          return (
            <div key={sb.id} className="flex items-center justify-between text-[11px] py-1 border-b border-border/20 last:border-0 leading-tight">
              <div className="flex items-center gap-1.5 text-foreground font-semibold">
                <span className="w-3.5 h-3.5 rounded bg-muted flex items-center justify-center text-[9px] font-mono font-bold text-muted-foreground">#{idx + 1}</span>
                <span>{sexLabelOf(sb.type)}</span>
              </div>
              <div className="text-right">
                {traits.length > 0 ? (
                  <span className="text-[9px] font-bold text-primary bg-primary/10 border border-primary/20 px-1 rounded">
                    {traits.join(", ")}
                  </span>
                ) : (
                  <span className="text-muted-foreground/50 italic text-[9px]">Normal</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
