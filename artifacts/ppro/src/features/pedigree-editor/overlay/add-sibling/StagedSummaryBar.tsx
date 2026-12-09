import { Info, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sexSummary, traitsSummary, type SiblingEntry } from "./types";

/** Strip above the footer: how many siblings are staged, their sexes and traits, and a Clear All button. */
export function StagedSummaryBar({
  count, newSiblings, onClearAll,
}: {
  count: number;
  newSiblings: SiblingEntry[];
  onClearAll: () => void;
}) {
  return (
    <div className="px-5 py-2 border-t border-border bg-muted/20 flex items-center justify-between text-[10px] text-muted-foreground uppercase tracking-widest font-semibold shrink-0">
      <div className="flex items-center gap-2">
        <Info className="w-3.5 h-3.5 text-muted-foreground/60" />
        <span className="tabular-nums font-bold text-foreground">{count}</span> staged sibling{count > 1 ? "s" : ""}
        <span className="text-border mx-1.5">|</span>
        <span className="font-bold text-foreground">{sexSummary(newSiblings)}</span>
        {traitsSummary(newSiblings) && (
          <>
            <span className="text-border mx-1.5">|</span>
            <span className="font-bold text-foreground">{traitsSummary(newSiblings)}</span>
          </>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onClearAll}
        className="h-7 px-2.5 text-[10px] font-bold text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md flex items-center gap-1.5 transition-all normal-case tracking-normal"
      >
        <Trash2 className="w-3.5 h-3.5" />
        <span>Clear All</span>
      </Button>
    </div>
  );
}
