// The pedigree editor page: loads one pedigree, then shows its toolbar, canvas and side panels.
import { useCallback } from "react";
import { useParams } from "wouter";
import { useGetPedigree } from "@workspace/api-client-react";
import { PedigreeEditorProvider, usePedigreeEditor } from "@/features/pedigree-editor/context";
import { RiskSettingsProvider } from "@/features/pedigree-editor/context/RiskSettingsContext";
import { PedigreeCanvasBody } from "@/features/pedigree-editor/PedigreeCanvasBody";
import { RibbonToolbar } from "@/features/pedigree-editor/toolbar/RibbonToolbar";
import { DraftBanner } from "@/features/pedigree-editor/overlay/DraftBanner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { FeatureTourModal } from "@/components/FeatureTourModal";
import { ThemeContext } from "@/lib/theme";
import { CanvasConfigOverrideProvider } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { CanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import type { RiskSettings } from "@/lib/risk-settings-canvas";
import { withRiskSettings } from "@/lib/risk-settings-canvas";
import { useCanvasScreen } from "@/pages/pedigree-canvas/useCanvasScreen";
import { ribbonEditProps, ribbonViewProps, ribbonPanelProps } from "@/pages/pedigree-canvas/ribbonProps";

// A fresh `{}` on every render would give the config provider a new value each drag frame,
// which re-renders every canvas piece that reads the config.
const NO_LOCAL_CONFIG: Partial<CanvasConfig> = {};

export default function PedigreeCanvas() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id, 10);
  const { isLoading } = useGetPedigree(id);

  if (isLoading) return <div className="flex items-center justify-center h-dvh" role="status" aria-live="polite"><div className="text-primary animate-pulse tracking-widest">LOADING...</div></div>;

  return (
    <PedigreeEditorProvider id={id}>
      <CanvasRiskSettings key={id}>
        <PedigreeCanvasInner />
      </CanvasRiskSettings>
    </PedigreeEditorProvider>
  );
}

// Keeps the risk calculator settings in the pedigree canvas, so every change goes through the same save path as other edits.
function CanvasRiskSettings({ children }: { children: React.ReactNode }) {
  const { state, ops } = usePedigreeEditor();
  const stored = state.canvas.settings?.risk ?? {};
  const { updateCanvas } = ops;
  const onStoredChange = useCallback((next: RiskSettings) => {
    updateCanvas((prev) => ({ ...prev, settings: withRiskSettings(prev.settings, next) }));
  }, [updateCanvas]);
  return <RiskSettingsProvider stored={stored} onStoredChange={onStoredChange}>{children}</RiskSettingsProvider>;
}

function PedigreeCanvasInner() {
  const { ctx, toggle, localTheme, handleUpdateLocalConfig, exportHandlers, showTour, setShowTour } = useCanvasScreen();
  const { state, pedigree, showDraftBanner, onRestoreDraft, handleDismissDraft } = ctx;

  return (
    <CanvasConfigOverrideProvider
      localConfig={state.canvas.settings?.config ?? NO_LOCAL_CONFIG}
      onUpdateConfig={handleUpdateLocalConfig}
    >
      <ThemeContext.Provider value={localTheme}>
        <div className="flex flex-col h-dvh overflow-hidden">
          <h1 className="sr-only">Pedigree Editor — {pedigree?.title ?? "Untitled"}</h1>
          {showDraftBanner && (
            <DraftBanner onRestore={onRestoreDraft} onDismiss={handleDismissDraft} />
          )}

          <RibbonToolbar
            {...ribbonEditProps(ctx, toggle)}
            {...ribbonViewProps(ctx, toggle)}
            {...ribbonPanelProps(ctx, toggle)}
            {...exportHandlers}
          />

          <PedigreeCanvasBody />

          {state.confirmProps && (
            <ConfirmDialog
              open={state.confirmOpen}
              title={state.confirmProps.title}
              message={state.confirmProps.message}
              variant={state.confirmProps.variant || "default"}
              onConfirm={() => { ctx.dispatch({ type: "SET_STATE", patch: { confirmOpen: false } }); state.confirmProps!.onConfirm(); }}
              onCancel={() => ctx.dispatch({ type: "SET_STATE", patch: { confirmOpen: false } })}
            />
          )}

          <FeatureTourModal
            open={showTour}
            onClose={() => setShowTour(false)}
          />
        </div>
      </ThemeContext.Provider>
    </CanvasConfigOverrideProvider>
  );
}
