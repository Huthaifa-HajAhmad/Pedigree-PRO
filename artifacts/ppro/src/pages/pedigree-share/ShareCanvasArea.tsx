import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

/** The read-only drawing on a dotted background, followed by the notes line when there are notes. */
export function ShareCanvasArea({ canvas, notes }: { canvas: CanvasData; notes: string | null }) {
  return (
    <>
      {/* Canvas — uses real canvas components for pixel-perfect fidelity */}
      <div className="flex-1 overflow-hidden relative bg-background"
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--muted-foreground) / 0.15) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}>
        {canvas.nodes.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-muted-foreground text-sm font-mono">No pedigree data in this canvas.</span>
          </div>
        ) : (
          <ReadOnlyCanvas canvas={canvas} />
        )}
      </div>

      {/* Notes footer */}
      {notes && (
        <div className="px-5 py-3 border-t flex-shrink-0 bg-card">
          <span className="text-xs text-muted-foreground mr-2 uppercase tracking-widest">Notes:</span>
          <span className="text-xs text-foreground/70">{notes}</span>
        </div>
      )}
    </>
  );
}
