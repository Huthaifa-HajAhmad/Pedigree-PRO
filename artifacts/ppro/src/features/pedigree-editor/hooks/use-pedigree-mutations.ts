import { useCallback } from "react";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { useNodeAttributes } from "./use-node-attributes";
import { useNodeClipboard } from "./use-node-clipboard";
import { useNodeCreation } from "./use-node-creation";
import { useSelectedNodeActions } from "./use-selected-node-actions";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

/** All the person-level edits the canvas can make: adding, copying, flags, type, colour and deleting. */
export function usePedigreeMutations(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  configRef: React.MutableRefObject<CanvasConfig>,
  canvasRef: React.MutableRefObject<CanvasData | null>,
  mouseCoordsRef: React.MutableRefObject<{ x: number; y: number } | null>,
  lastDragEndTimeRef: React.MutableRefObject<number>,
  dispatch: (action: PedigreeEditorAction) => void
) {
  const { copySelectedNodes, pasteNodes } = useNodeClipboard(stateRef, mouseCoordsRef, dispatch);
  const creation = useNodeCreation(stateRef, configRef, canvasRef, dispatch);
  const attributes = useNodeAttributes(stateRef, dispatch);
  const selected = useSelectedNodeActions(stateRef, dispatch);

  const handleNodeContextMenu = useCallback((nid: string, e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation();
    const currentSelected = stateRef.current.selectedIds;
    const newSelected = currentSelected.has(nid) ? currentSelected : new Set([nid]);
    dispatch({
      type: "SET_STATE",
      patch: {
        selectedIds: newSelected,
        contextMenu: { nodeId: nid, x: e.clientX, y: e.clientY },
        showSettings: false
      }
    });
  }, [stateRef, dispatch]);

  const handleNodeDoubleClick = useCallback((nid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (Date.now() - lastDragEndTimeRef.current < 400) return;
    dispatch({ type: "SET_STATE", patch: { selectedIds: new Set([nid]), showSettings: false } });
  }, [lastDragEndTimeRef, dispatch]);

  return {
    ...creation,
    ...attributes,
    ...selected,
    copySelectedNodes,
    pasteNodes,
    handleNodeContextMenu,
    handleNodeDoubleClick,
  };
}
