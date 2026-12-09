// Builds the prop groups for the canvas ribbon toolbar, grouped by what they control: editing, view, and panels.
import { getTemplateOptions, buildTemplate } from "@/features/pedigree-editor/utils/templates";
import type { usePedigreeEditor } from "@/features/pedigree-editor/context";
import type { CanvasToggles } from "@/pages/pedigree-canvas/useCanvasToggles";

type EditorContext = ReturnType<typeof usePedigreeEditor>;

/** Undo, redo, selection, linking and twin-marking. */
export function ribbonEditProps(ctx: EditorContext, toggle: CanvasToggles) {
  const { state, ops, memo, dispatch } = ctx;
  return {
    addNode: ops.addNode,
    linkMode: state.linkMode, linkSource: state.linkSource,
    setLinkMode: toggle.setLinkMode,
    setLinkSource: toggle.setLinkSource,
    selectedIds: state.selectedIds,
    createConsanguinityEdge: ops.createConsanguinityEdge,
    createCoupleEdge: ops.createCoupleEdge,
    undo: ops.undo, redo: ops.redo, deleteSelected: ops.deleteSelected,
    historyLength: state.history.length, futureLength: state.future.length,
    selectedCount: state.selectedIds.size, anySelected: memo.anySelected,
    clearSelection: () => dispatch({ type: "SET_STATE", patch: { selectedIds: new Set(), selectedAnnotationId: null } }),
    twinSelectMode: state.twinSelectMode,
    twinCandidateIds: state.twinCandidateIds,
    toggleTwinSelectMode: ops.toggleTwinSelectMode,
    markAsTwins: ops.markAsTwins,
  };
}

/** Zoom, snapping, grid, minimap, auto layout, labels and templates. */
export function ribbonViewProps(ctx: EditorContext, toggle: CanvasToggles) {
  const { state, ops } = ctx;
  return {
    viewBox: state.viewBox, setViewBox: toggle.setViewBox,
    snapEnabled: state.snapEnabled, setSnapEnabled: toggle.setSnapEnabled,
    showGrid: state.showGrid, setShowGrid: toggle.setShowGrid,
    showMinimap: state.showMinimap, setShowMinimap: toggle.setShowMinimap,
    fitToScreen: ops.fitToScreen, W: 1400, H: 900,
    canvasNodes: state.canvas.nodes, canvasEdges: state.canvas.edges,
    showLayoutMenu: state.showLayoutMenu, setShowLayoutMenu: toggle.setShowLayoutMenu,
    liveLayout: state.liveLayout, setLiveLayout: toggle.setLiveLayout,
    runAutoLayout: ops.runAutoLayout,
    showAutoLabels: state.showAutoLabels, setShowAutoLabels: toggle.setShowAutoLabels,
    showLabelsMenu: state.showLabelsMenu, setShowLabelsMenu: toggle.setShowLabelsMenu,
    bakeEmptyLabels: ops.bakeEmptyLabels, bakeAllLabels: ops.bakeAllLabels,
    updateCanvas: ops.updateCanvas,
    showTemplates: state.showTemplates, setShowTemplates: toggle.setShowTemplates,
    templates: getTemplateOptions(), buildTemplate,
  };
}

/** Side panels (risk, validation, legend, settings, versions), saving, sharing and the pedigree's own actions. */
export function ribbonPanelProps(ctx: EditorContext, toggle: CanvasToggles) {
  const { state, ops, memo, pedigree } = ctx;
  return {
    showRiskPanel: state.showRiskPanel, setShowRiskPanel: toggle.setShowRiskPanel,
    showValidation: state.showValidation, setShowValidation: toggle.setShowValidation,
    validation: { errorCount: memo.validation.errorCount, warningCount: memo.validation.warningCount },
    showLegend: state.showLegend, setShowLegend: toggle.setShowLegend,
    showSettings: state.showSettings, setShowSettings: toggle.setShowSettings,
    saveStatus: state.saveStatus,
    handleSaveVersion: ops.handleSaveVersion,
    showSaveModal: state.showSaveModal, setShowSaveModal: toggle.setShowSaveModal,
    sessionLabel: state.sessionLabel, setSessionLabel: toggle.setSessionLabel,
    commitSaveVersion: ops.commitSaveVersion, saveVersion: { isPending: ctx.saveVersionPending },
    showVersions: state.showVersions, setShowVersions: toggle.setShowVersions,
    setShowShareModal: toggle.setShowShareModal,
    showExportMenu: state.showExportMenu, setShowExportMenu: toggle.setShowExportMenu,
    exportingFormat: state.exportingFormat,
    pedigreeTitle: pedigree?.title ?? "",
    onDeletePedigree: () => ops.handleDeletePedigree(pedigree?.id ?? 0, pedigree?.title ?? ""),
  };
}
