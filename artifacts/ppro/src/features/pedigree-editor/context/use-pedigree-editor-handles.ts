import { useCallback } from "react";
import { useArrangePedigree } from "../hooks/use-arrange-pedigree";
import { useLayoutFailureNotice } from "../hooks/use-layout-failure-notice";
import { useNodeClick } from "../hooks/use-node-click";
import { usePedigreeAlignment } from "../hooks/use-pedigree-alignment";
import { usePedigreeAnnotations } from "../hooks/use-pedigree-annotations";
import { usePedigreeCanvas } from "../hooks/use-pedigree-canvas";
import { usePedigreeGraphOperations } from "../hooks/use-pedigree-graph-operations";
import { usePedigreeMutations } from "../hooks/use-pedigree-mutations";
import { VIEWPORT_W, VIEWPORT_H } from "./editor-viewport";
import { useCanvasCommands } from "./use-canvas-commands";
import { useCanvasDerived } from "./use-canvas-derived";
import { useCanvasSync } from "./use-canvas-sync";
import { useEditorCore } from "./use-editor-core";
import { useEditorSetters } from "./use-editor-setters";
import { usePedigreeSaveActions } from "./use-pedigree-save-actions";
import { usePedigreeTabActions } from "./use-pedigree-tab-actions";
import { usePedigreeTabSync } from "./use-pedigree-tab-sync";
import { usePedigreeVersionActions } from "./use-pedigree-version-actions";

export type EditorCore = ReturnType<typeof useEditorCore>;

/** Calls every editor hook in order and returns what they produced, grouped by area. */
export function usePedigreeEditorHandles(id: number, core: EditorCore) {
  const { data, state, stateRef, config, configRef, refs, dispatch, draft } = core;
  const { skipLiveLayoutRef, initialSyncDoneRef } = refs;

  const commands = useCanvasCommands(stateRef, dispatch, skipLiveLayoutRef);
  const setters = useEditorSetters(stateRef, dispatch);
  const saves = usePedigreeSaveActions({ id, state, stateRef, dispatch, data, clearDraft: draft.clearDraft });
  const versions = usePedigreeVersionActions({ id, data, dispatch, openConfirm: commands.openConfirm, skipLiveLayoutRef, initialSyncDoneRef, handleRestoreDraft: draft.handleRestoreDraft });
  useCanvasSync({ canvas: state.canvas, canvasData: data.pedigree?.canvas_data, dispatch, skipLiveLayoutRef, initialSyncDoneRef });
  const derived = useCanvasDerived(state, config.nodeSize);
  const tabSync = usePedigreeTabSync(data.pedigree, data.allPedigrees);
  const tabActions = usePedigreeTabActions({ tabs: tabSync.tabs, closeTab: tabSync.closeTab, setLocation: tabSync.setLocation, renameTabLocal: tabSync.renameTabLocal, updatePedigree: data.updatePedigree, deletePedigree: data.deletePedigree, queryClient: data.queryClient, openConfirm: commands.openConfirm });
  const runAutoLayout = useArrangePedigree(stateRef, configRef, dispatch, VIEWPORT_W, VIEWPORT_H);

  useLayoutFailureNotice(state.layoutFailureCount, state.layoutFailureReason, state.canvas.nodes
    .filter(node => state.layoutFailureNodeIds.includes(node.id))
    .map(node => node.label || `unlabelled ${node.type}`));

  const canvas = usePedigreeCanvas({
    stateRef, dispatch, svgRef: refs.svgRef, lassoRef: refs.lassoRef, isLassoingRef: refs.isLassoingRef,
    lassoRectRef: refs.lassoRectRef, spaceHeldRef: refs.spaceHeldRef, preDragCanvasRef: refs.preDragCanvasRef,
    rafRef: refs.rafRef, pendingAnnDragRef: refs.pendingAnnDragRef,
    justCtrlSelectedNodeIdRef: refs.justCtrlSelectedNodeIdRef,
  });
  const { getSVGCoords, handleMouseMove, lastDragEndTimeRef } = canvas;
  const { mouseCoordsRef } = refs;
  const mutations = usePedigreeMutations(stateRef, configRef, refs.canvasRef, mouseCoordsRef, lastDragEndTimeRef, dispatch);
  const graph = usePedigreeGraphOperations(configRef, dispatch);
  const annotations = usePedigreeAnnotations(dispatch);
  const alignment = usePedigreeAlignment(stateRef, dispatch);
  const handleNodeClick = useNodeClick(stateRef, configRef, dispatch, lastDragEndTimeRef, refs.justCtrlSelectedNodeIdRef);

  const handleMouseMoveWithCoords = useCallback((e: React.MouseEvent) => {
    const coords = getSVGCoords(e);
    if (coords) {
      mouseCoordsRef.current = coords;
    }
    handleMouseMove(e);
  }, [getSVGCoords, handleMouseMove, mouseCoordsRef]);

  return {
    commands, setters, saves, versions, derived, tabSync, tabActions, runAutoLayout, canvas,
    mutations, graph, annotations, alignment, handleNodeClick, handleMouseMoveWithCoords,
  };
}

export type EditorHandles = ReturnType<typeof usePedigreeEditorHandles>;
