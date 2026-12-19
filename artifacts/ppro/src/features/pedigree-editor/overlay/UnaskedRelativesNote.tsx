import { Button } from "@/components/ui/button";

/** Explains the dashed people left on the chart after the interview is closed. */
export function UnaskedRelativesNote({
  count,
  onResume,
  onRemove,
}: {
  count: number;
  onResume: () => void;
  onRemove: () => void;
}) {
  // The wrapper lets the note react to the canvas width. On a narrow canvas the minimap fills the
  // bottom, so the note moves to the top, below the "Family" button.
  return (
    <div data-print-hidden className="@container pointer-events-none absolute inset-0 z-10">
      <section
        aria-label="Relatives not asked about yet"
        data-testid="unasked-relatives-note"
        className="pointer-events-auto absolute bottom-3 left-3 w-[17rem] @max-lg:bottom-auto @max-lg:top-16 rounded-xl border border-border bg-card p-3 shadow-md animate-in fade-in duration-200"
      >
        <p className="text-xs font-semibold text-foreground">
          {count} {count === 1 ? "relative" : "relatives"} not asked about yet
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
          Shown with dashed lines. Risk results and exports leave them out until you record something about them.
        </p>
        <div className="mt-2.5 flex gap-2">
          <Button type="button" size="sm" onClick={onResume} className="pointer-coarse:min-h-11">
            Resume interview
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            title="Remove them from the chart. You can undo this."
            onClick={onRemove}
            className="pointer-coarse:min-h-11"
          >
            Remove
          </Button>
        </div>
      </section>
    </div>
  );
}
