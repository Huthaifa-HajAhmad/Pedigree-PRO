import { AlertTriangle, RefreshCw, Plus } from "lucide-react";

export function WizardPlacementConfirm({ onReplace, onAppend }: { onReplace: () => void; onAppend: () => void }) {
  return (
    <div className="flex-1 p-6 overflow-y-auto min-h-0 flex flex-col items-center justify-center text-center">
      <div className="w-11 h-11 rounded-xl border border-border bg-muted/50 flex items-center justify-center mb-3 text-foreground">
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">Pedigree Placement Options</h3>
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          Your canvas already contains family members. Choose how to place the newly configured pedigree.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-md mt-5">
        <button
          type="button"
          onClick={onReplace}
          className="flex-1 p-4 rounded-xl border border-border bg-card hover:bg-destructive/5 hover:border-destructive/40 transition-colors text-center flex flex-col items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="w-9 h-9 rounded-lg bg-destructive/10 flex items-center justify-center text-destructive shrink-0">
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-foreground">Clear &amp; Replace</h4>
            <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
              Clear the current pedigree and start fresh with this family.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onAppend}
          className="flex-1 p-4 rounded-xl border border-border bg-card hover:bg-primary/5 hover:border-primary/40 transition-colors text-center flex flex-col items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-foreground">Add Alongside</h4>
            <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
              Keep your current pedigree and place this family next to it.
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}
