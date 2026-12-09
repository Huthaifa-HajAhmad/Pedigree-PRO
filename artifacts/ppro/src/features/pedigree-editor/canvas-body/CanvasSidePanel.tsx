import { SidePanelDrawer } from "./SidePanelDrawer";
import { useSidePanelActions } from "./use-side-panel-actions";
import { usePedigreeEditor } from "@/features/pedigree-editor/context/usePedigreeEditor";

interface CanvasSidePanelProps {
  isPropertiesPanelOpen: boolean;
  sidePanelWidth: number;
  onResizeMouseDown: (e: React.MouseEvent) => void;
}

/** The right-hand drawer with properties, settings, risk, validation and versions. */
export function CanvasSidePanel({ isPropertiesPanelOpen, sidePanelWidth, onResizeMouseDown }: CanvasSidePanelProps) {
  const { state, memo } = usePedigreeEditor();
  const actions = useSidePanelActions();
  const { canvas, selectedIds, selectedAnnotationId, showSettings, showRiskPanel, showValidation, showVersions, riskMode, expandedIssueId } = state;
  return (
    <SidePanelDrawer
      sidePanelWidth={sidePanelWidth}
      onResizeMouseDown={onResizeMouseDown}
      isPropertiesPanelOpen={isPropertiesPanelOpen}
      showSettings={showSettings}
      showRiskPanel={showRiskPanel}
      showValidation={showValidation}
      showVersions={showVersions}
      selectedIds={selectedIds}
      canvasNodes={canvas.nodes}
      canvasEdges={canvas.edges}
      canvasAnnotations={canvas.annotations}
      selectedAnnotationId={selectedAnnotationId}
      {...actions}
      canvas={canvas}
      riskMode={riskMode}
      validation={memo.validation}
      expandedIssueId={expandedIssueId}
    />
  );
}
