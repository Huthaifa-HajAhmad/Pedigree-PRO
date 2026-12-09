import { GitBranch } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";

/** Marks the selected siblings as identical or fraternal twins, or removes an existing twin marking. */
export function TwinsSection({
  selectedIds,
  hasExistingTwins,
  onMarkAsTwins,
  onUnmarkTwins,
}: {
  selectedIds: Set<string>;
  hasExistingTwins: boolean;
  onMarkAsTwins: (nodeIds: string[], twinType: "m" | "d") => void;
  onUnmarkTwins: (nodeIds: string[]) => void;
}) {
  return (
    <PanelSection title="Twins" icon={<GitBranch className="w-3 h-3" />}>
      {hasExistingTwins ? (
        <button type="button" onClick={() => onUnmarkTwins([...selectedIds])}
          className="w-full py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:border-destructive/60 hover:text-destructive transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
          Remove twin marking
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-1">
          <button type="button" onClick={() => onMarkAsTwins([...selectedIds], "m")}
            className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            Identical
          </button>
          <button type="button" onClick={() => onMarkAsTwins([...selectedIds], "d")}
            className="py-1.5 text-xs border border-border/80 rounded-lg text-muted-foreground hover:bg-accent/30 hover:border-muted-foreground/30 hover:text-foreground transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            Fraternal
          </button>
        </div>
      )}
    </PanelSection>
  );
}
