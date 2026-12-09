import { Camera, X } from "lucide-react";
import { LegendSymbol } from "./LegendSymbol";
import type { LegendEntry } from "./types";

/** The open legend card in the corner of the canvas. */
export function ExpandedLegendCard({
  entries, className, isControlled, onCollapse, onOpenPublication,
}: {
  entries: LegendEntry[];
  className: string;
  isControlled: boolean;
  onCollapse: () => void;
  onOpenPublication: () => void;
}) {
  return (
    <div className={`absolute bottom-4 left-4 z-10 rounded-lg border border-border/50 bg-popover/95 backdrop-blur-sm shadow-lg p-2 w-[180px] overflow-hidden ${className}`}>
      <LegendCardHeader isControlled={isControlled} onCollapse={onCollapse} onOpenPublication={onOpenPublication} />
      <div className="max-h-[240px] overflow-y-auto">
        <div className="flex flex-col gap-1.5">
          {entries.map((e) => (
            <div key={e.key} className="flex items-center gap-2">
              <div className="flex-shrink-0 flex items-center justify-center w-[22px]">
                <LegendSymbol k={e.key} />
              </div>
              <span className="text-[11px] text-muted-foreground">
                {e.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The "Legend" title with the publication-layout button and, when not controlled, a close button. */
function LegendCardHeader({ isControlled, onCollapse, onOpenPublication }: {
  isControlled: boolean;
  onCollapse: () => void;
  onOpenPublication: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-2">
      <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/50">
        Legend
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          title="Publication Layout"
          onClick={onOpenPublication}
          className="text-muted-foreground hover:text-foreground transition-colors p-0.5 rounded hover:bg-accent/40"
          aria-label="Open publication legend"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
        {!isControlled && (
          <button
            type="button"
            aria-label="Close legend"
            onClick={onCollapse}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
