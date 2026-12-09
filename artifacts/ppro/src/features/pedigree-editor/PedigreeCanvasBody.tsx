import { useLocation } from "wouter";
import { CanvasDialogs } from "./canvas-body/CanvasDialogs";
import { CanvasSidePanel } from "./canvas-body/CanvasSidePanel";
import { CanvasStage } from "./canvas-body/CanvasStage";
import { useCanvasBodyDerived } from "./canvas-body/use-canvas-body-derived";
import { useCanvasBodyInput } from "./canvas-body/use-canvas-body-input";
import { useCanvasBodyKeys } from "./canvas-body/use-canvas-body-keys";
import { useCreatePedigreeAction } from "./canvas-body/use-create-pedigree";
import { useSelectionToast } from "./canvas-body/use-selection-toast";
import { useSidePanelResize } from "./canvas-body/use-side-panel-resize";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";
import { useToast } from "@/hooks/use-toast";

/** The canvas area of the pedigree editor: the drawing stage, the side panel and the dialogs. */
export function PedigreeCanvasBody() {
  const { state, ops, dispatch, profiles } = usePedigreeEditor();
  const [, navigate] = useLocation();
  const { config, updateConfig } = useCanvasConfig();
  const { toast } = useToast();
  const handleCreateNewPedigree = useCreatePedigreeAction({ ops, profiles, navigate, toast });
  const { sidePanelWidth, handleResizeMouseDown } = useSidePanelResize();
  useSelectionToast(state.selectedIds?.size ?? 0, toast);
  useCanvasBodyKeys({
    showRiskPanel: state.showRiskPanel, showValidation: state.showValidation,
    showVersions: state.showVersions, showSettings: state.showSettings,
    devMode: config.devMode, dispatch, updateConfig,
  });
  const { railHandlers, touchHandlers, annotationHandlers } = useCanvasBodyInput(config);
  const {
    nodeIdsWithEdges, familyOffsets, labelShifts, diffs, previewVersion, isPropertiesPanelOpen, isSidePanelOpen,
  } = useCanvasBodyDerived(config);

  return (
    <div className="flex flex-col flex-1 overflow-hidden relative" data-print-area>
      <CanvasStage
        isSidePanelOpen={isSidePanelOpen}
        sidePanelWidth={sidePanelWidth}
        previewVersion={previewVersion}
        diffs={diffs}
        familyOffsets={familyOffsets}
        labelShifts={labelShifts}
        nodeIdsWithEdges={nodeIdsWithEdges}
        railHandlers={railHandlers}
        touchHandlers={touchHandlers}
        annotationHandlers={annotationHandlers}
        handleCreateNewPedigree={handleCreateNewPedigree}
        navigate={navigate}
      />
      {isSidePanelOpen && (
        <CanvasSidePanel
          isPropertiesPanelOpen={isPropertiesPanelOpen}
          sidePanelWidth={sidePanelWidth}
          onResizeMouseDown={handleResizeMouseDown}
        />
      )}
      <CanvasDialogs />
    </div>
  );
}
