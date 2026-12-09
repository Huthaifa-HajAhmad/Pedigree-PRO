import { useMemo } from "react";
import { Save, Clock } from "lucide-react";
import { PanelShell } from "@/components/shared/panels/PanelShell";
import { usePedigreeEditor } from "@/features/pedigree-editor/context";
import { toVersionItems } from "@/features/pedigree-editor/panels/version-history/version-items";
import { VersionListBody } from "@/features/pedigree-editor/panels/version-history/VersionListBody";
import { VersionPreviewFooter } from "@/features/pedigree-editor/panels/version-history/VersionPreviewFooter";

export function VersionHistoryPanel({ onClose }: { onClose: () => void }) {
  const { state, dispatch, ops, versions, versionsLoading, profiles } = usePedigreeEditor();
  const versionItems = useMemo(() => toVersionItems(versions), [versions]);

  return (
    <PanelShell
      title="Version History"
      icon={<Clock className="w-3.5 h-3.5" />}
      onClose={onClose}
      width="w-full"
      disableScroll={true}
      actions={
        <button
          type="button"
          aria-label="Save current session"
          onClick={ops.handleSaveVersion}
          title="Save current session"
          className="p-1.5 rounded hover:bg-accent transition-colors text-muted-foreground hover:text-primary"
        >
          <Save className="w-3.5 h-3.5" />
        </button>
      }
    >
      <div className="flex flex-col h-full overflow-hidden min-h-0">
        <p className="text-xs text-muted-foreground flex-shrink-0 mb-3">Select any snapshot below to preview changes</p>
        <VersionListBody
          items={versionItems}
          loading={versionsLoading}
          previewId={state.isPreviewMode ? state.previewVersionId : null}
          profiles={profiles}
          onPreview={ops.handlePreviewVersion}
          onExitPreview={() => dispatch({ type: "EXIT_PREVIEW" })}
          onRestore={ops.handleRestoreVersion}
          onDelete={ops.handleDeleteVersion}
        />

        {state.isPreviewMode && (
          <VersionPreviewFooter
            showVisualDiff={state.showVisualDiff}
            onToggleDiff={(enabled) => dispatch({ type: "TOGGLE_VISUAL_DIFF", enabled })}
            onRestore={() => ops.handleRestoreVersion(state.previewVersionId || 0)}
            onExit={() => dispatch({ type: "EXIT_PREVIEW" })}
          />
        )}
      </div>
    </PanelShell>
  );
}
