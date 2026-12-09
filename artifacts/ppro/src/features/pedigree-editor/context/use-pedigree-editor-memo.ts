import { useMemo } from "react";
import { VIEWPORT_W, VIEWPORT_H } from "./editor-viewport";
import type { PedigreeEditorContextValue } from "./types";
import type { EditorCore, EditorHandles } from "./use-pedigree-editor-handles";

const MM_W = 140;
const MM_H = 90;

/** The `ops` part of the editor context: every command the UI can call. */
function buildEditorOps(h: EditorHandles) {
  return {
    updateCanvas: h.commands.updateCanvas, undo: h.commands.undo, redo: h.commands.redo,
    addNode: h.mutations.addNode, addContextNode: h.mutations.addContextNode, toggleNodeProp: h.mutations.toggleNodeProp,
    setNodeType: h.mutations.setNodeType, setNodeColor: h.mutations.setNodeColor,
    handleNodeContextMenu: h.mutations.handleNodeContextMenu, handleNodeDoubleClick: h.mutations.handleNodeDoubleClick,
    handleNodeClick: h.handleNodeClick, deleteSelected: h.mutations.deleteSelected, updateSelectedNode: h.mutations.updateSelectedNode,
    bulkUpdate: h.mutations.bulkUpdate, alignSelected: h.alignment.alignSelected, distributeSelected: h.alignment.distributeSelected,
    addAnnotation: h.annotations.addAnnotation, addFreeAnnotation: h.annotations.addFreeAnnotation,
    updateAnnotation: h.annotations.updateAnnotation, deleteAnnotation: h.annotations.deleteAnnotation,
    runAutoLayout: h.runAutoLayout, bakeEmptyLabels: h.commands.bakeEmptyLabels, bakeAllLabels: h.commands.bakeAllLabels,
    openConfirm: h.commands.openConfirm, navigateArrow: h.setters.navigateArrow,
    handleCloseTab: h.tabActions.handleCloseTab, openTab: h.tabSync.openTab, reorderTabs: h.tabSync.reorderTabs,
    renameTab: h.tabActions.renameTab, fitToScreen: h.canvas.fitToScreen, getSVGCoords: h.canvas.getSVGCoords,
    handleDragStart: h.canvas.handleDragStart,
    handleMouseMove: h.handleMouseMoveWithCoords, handleMouseUp: h.canvas.handleMouseUp,
    handleSVGMouseDown: h.canvas.handleSVGMouseDown, handleWheel: h.canvas.handleWheel,
    handleSaveVersion: h.saves.handleSaveVersion, commitSaveVersion: h.saves.commitSaveVersion,
    handleDeleteVersion: h.versions.handleDeleteVersion, handleRestoreVersion: h.versions.handleRestoreVersion,
    handlePreviewVersion: h.versions.handlePreviewVersion,
    createConsanguinityEdge: h.graph.createConsanguinityEdge, createCoupleEdge: h.graph.createCoupleEdge,
    createCoupleAndChild: h.graph.createCoupleAndChild, createParentsForGroup: h.graph.createParentsForGroup,
    addSiblings: h.graph.addSiblings, markAsTwins: h.graph.markAsTwins, unmarkTwins: h.graph.unmarkTwins,
    removeEdges: h.graph.removeEdges, updateEdgeType: h.graph.updateEdgeType, toggleCoupleInverted: h.graph.toggleCoupleInverted,
    toggleTwinSelectMode: h.commands.toggleTwinSelectMode, clearTwinCandidates: h.commands.clearTwinCandidates,
    handleDeletePedigree: h.tabActions.handleDeletePedigree, backgroundSaveVersion: h.saves.backgroundSaveVersion,
    copySelectedNodes: h.mutations.copySelectedNodes, pasteNodes: h.mutations.pasteNodes,
  };
}

/** Assembles the full context value from the editor core and the hook results. */
function buildEditorValue(core: EditorCore, h: EditorHandles, vbW: number, vbH: number): PedigreeEditorContextValue {
  const { state, dispatch, refs, draft, data } = core;
  return {
    state, dispatch,
    ops: buildEditorOps(h),
    memo: {
      autoLabels: h.derived.autoLabels, validation: h.derived.validation, searchMatches: h.derived.searchMatches,
      generationRailEntries: h.derived.generationRailEntries, legendEntries: h.derived.legendEntries,
      visibleGenRows: h.derived.visibleGenRows, vbW, vbH, MM_W, MM_H,
      singleSelected: state.selectedIds.size === 1 ? state.canvas.nodes.find((n) => state.selectedIds.has(n.id)) ?? null : null,
      anySelected: state.selectedIds.size > 0, tabItems: h.tabSync.tabItems,
    },
    refs: {
      svgRef: refs.svgRef, canvasRef: refs.canvasRef, preDragCanvasRef: refs.preDragCanvasRef, lassoRef: refs.lassoRef,
      isLassoingRef: refs.isLassoingRef, lassoRectRef: refs.lassoRectRef, spaceHeldRef: refs.spaceHeldRef,
      rafRef: refs.rafRef, searchInputRef: refs.searchInputRef, draftKeyRef: refs.draftKeyRef,
      draftEnabledRef: draft.draftEnabledRef, pendingAnnDragRef: refs.pendingAnnDragRef,
    },
    pedigree: data.pedigree, versions: data.versions, versionsLoading: data.versionsLoading, profiles: data.profiles,
    saveVersionPending: data.saveVersionMutation.isPending, showDraftBanner: draft.showDraftBanner,
    onRestoreDraft: h.versions.onRestoreDraft, handleDismissDraft: draft.handleDismissDraft,
  };
}

/**
 * Memoises the context value. It is rebuilt only when one of the listed values changes,
 * the same as before the split.
 */
export function usePedigreeEditorMemo(core: EditorCore, h: EditorHandles): PedigreeEditorContextValue {
  const vbW = VIEWPORT_W * core.state.viewBox.zoom;
  const vbH = VIEWPORT_H * core.state.viewBox.zoom;

  return useMemo<PedigreeEditorContextValue>(() => buildEditorValue(core, h, vbW, vbH), [
    core.state, h.commands.updateCanvas, h.commands.undo, h.commands.redo,
    h.mutations.addNode, h.mutations.addContextNode, h.mutations.toggleNodeProp, h.mutations.setNodeType,
    h.mutations.setNodeColor, h.mutations.handleNodeContextMenu, h.mutations.handleNodeDoubleClick, h.handleNodeClick,
    h.mutations.deleteSelected, h.mutations.updateSelectedNode, h.mutations.bulkUpdate, h.alignment.alignSelected,
    h.alignment.distributeSelected, h.annotations.addAnnotation, h.annotations.addFreeAnnotation,
    h.annotations.updateAnnotation, h.annotations.deleteAnnotation, h.runAutoLayout, h.commands.bakeEmptyLabels,
    h.commands.bakeAllLabels, h.commands.openConfirm, h.setters.navigateArrow, h.tabActions.handleCloseTab,
    h.tabSync.openTab, h.tabSync.reorderTabs, h.tabActions.renameTab, h.canvas.fitToScreen, h.canvas.getSVGCoords,
    h.canvas.handleDragStart, h.handleMouseMoveWithCoords, h.canvas.handleMouseUp, h.canvas.handleSVGMouseDown,
    h.canvas.handleWheel, h.saves.commitSaveVersion, h.versions.handleDeleteVersion, h.versions.handleRestoreVersion,
    h.versions.handlePreviewVersion, h.graph.createConsanguinityEdge, h.graph.createCoupleEdge,
    h.graph.createCoupleAndChild, h.graph.createParentsForGroup, h.graph.addSiblings, h.graph.markAsTwins,
    h.graph.unmarkTwins, h.graph.removeEdges, h.graph.updateEdgeType, h.graph.toggleCoupleInverted,
    h.commands.toggleTwinSelectMode, h.commands.clearTwinCandidates, h.tabActions.handleDeletePedigree,
    h.saves.backgroundSaveVersion, h.derived.autoLabels, h.derived.validation, h.derived.searchMatches,
    h.derived.generationRailEntries, h.derived.legendEntries, h.derived.visibleGenRows, vbW, vbH, MM_W, MM_H,
    h.tabSync.tabItems, core.data.saveVersionMutation.isPending, core.data.deleteVersionMutation.isPending,
    h.mutations.copySelectedNodes, h.mutations.pasteNodes,
  ]);
}
