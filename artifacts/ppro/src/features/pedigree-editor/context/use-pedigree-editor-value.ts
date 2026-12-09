import { VIEWPORT_W, VIEWPORT_H } from "./editor-viewport";
import type { PedigreeEditorContextValue } from "./types";
import { useEditorCore } from "./use-editor-core";
import { usePedigreeEditorHandles } from "./use-pedigree-editor-handles";
import { usePedigreeEditorMemo } from "./use-pedigree-editor-memo";
import { usePedigreeKeyboard } from "@/hooks/use-pedigree-keyboard";

/** Builds the whole editor context value: state, operations, derived values and refs. */
export function usePedigreeEditorValue(id: number): PedigreeEditorContextValue {
  const core = useEditorCore(id);
  const h = usePedigreeEditorHandles(id, core);
  const { state, stateRef, dispatch, refs } = core;

  usePedigreeKeyboard({
    deleteSelected: h.mutations.deleteSelected, deleteAnnotation: h.annotations.deleteAnnotation,
    selectedAnnotationId: state.selectedAnnotationId,
    selectedNode: state.selectedIds.size === 1 ? state.canvas.nodes.find((n) => state.selectedIds.has(n.id)) ?? null : null,
    updateSelectedNode: h.mutations.updateSelectedNode, addNode: h.mutations.addNode, addContextNode: h.mutations.addContextNode,
    undo: h.commands.undo, redo: h.commands.redo, navigateArrow: h.setters.navigateArrow,
    showSearch: state.showSearch, fitToScreen: h.canvas.fitToScreen,
    runAutoLayout: (rp: boolean, isManual?: boolean) => h.runAutoLayout(rp, isManual),
    setShowSearch: h.setters.setShowSearch, setSearchQuery: h.setters.setSearchQuery, setSelectedIds: h.setters.setSelectedIds,
    setLinkMode: h.setters.setLinkMode, setLinkSource: h.setters.setLinkSource,
    setSelectedAnnotationId: h.setters.setSelectedAnnotationId, setViewBox: h.setters.setViewBox,
    spaceHeldRef: refs.spaceHeldRef, setSpaceHeld: h.setters.setSpaceHeld, searchInputRef: refs.searchInputRef,
    twinSelectMode: state.twinSelectMode,
    setTwinSelectMode: (v) => { const nv = typeof v === "function" ? v(stateRef.current.twinSelectMode) : v; dispatch({ type: "SET_STATE", patch: { twinSelectMode: nv, twinCandidateIds: nv ? stateRef.current.twinCandidateIds : new Set<string>() } }); },
    clearTwinCandidates: h.commands.clearTwinCandidates, selectedIds: state.selectedIds, canvasNodes: state.canvas.nodes,
    createCoupleAndChild: h.graph.createCoupleAndChild, createCoupleEdge: h.graph.createCoupleEdge,
    createConsanguinityEdge: h.graph.createConsanguinityEdge, W: VIEWPORT_W, H: VIEWPORT_H, isPreviewMode: state.isPreviewMode,
    copySelectedNodes: h.mutations.copySelectedNodes, pasteNodes: h.mutations.pasteNodes,
  });

  return usePedigreeEditorMemo(core, h);
}
