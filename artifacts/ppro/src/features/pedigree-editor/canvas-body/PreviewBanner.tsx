import type { usePreviewDiff } from "./use-preview-diff";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

/** The bar shown above the canvas while a saved version is being previewed. */
export function PreviewBanner({ previewVersion }: { previewVersion: ReturnType<typeof usePreviewDiff>["previewVersion"] }) {
  const { state, ops, dispatch } = usePedigreeEditor();
  if (!state.isPreviewMode) return null;
  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-4 px-4 py-2 border border-border rounded-lg shadow-lg bg-background/90 backdrop-blur-md">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        <span className="text-xs font-semibold text-foreground">
          Viewing: {previewVersion ? (previewVersion.label || `Version ${previewVersion.version_number}`) : "Historical Version"}
        </span>
        <span className="text-[10px] text-muted-foreground uppercase bg-muted px-1.5 py-0.5 rounded font-bold">
          Read-Only
        </span>
      </div>

      <div className="h-4 w-px bg-border" />

      <label className="flex items-center gap-1.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={state.showVisualDiff}
          onChange={(e) => dispatch({ type: "TOGGLE_VISUAL_DIFF", enabled: e.target.checked })}
          className="w-3.5 h-3.5 rounded border-gray-300 text-primary focus:ring-primary"
        />
        <span className="text-xs text-muted-foreground font-medium">Highlight Changes</span>
      </label>

      <div className="h-4 w-px bg-border" />

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => ops.handleRestoreVersion(state.previewVersionId || 0)}
          className="px-2.5 py-1 text-xs font-semibold rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Restore
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: "EXIT_PREVIEW" })}
          className="px-2.5 py-1 text-xs font-semibold rounded border border-border hover:bg-accent transition-colors"
        >
          Exit Preview
        </button>
      </div>
    </div>
  );
}
