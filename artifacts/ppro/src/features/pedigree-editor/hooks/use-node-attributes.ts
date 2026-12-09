import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { withNodeColor, withNodeType, withToggledFlag, type NodeFlag } from "../utils/node-mutations";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Changes one person's flags, type or colour. When that person is in a selection, the whole selection changes. */
export function useNodeAttributes(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const toggleNodeProp = useCallback((nid: string, prop: NodeFlag) => {
    const selected = stateRef.current.selectedIds;
    const targets = selected.has(nid) ? selected : new Set([nid]);
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withToggledFlag(p, nid, prop, targets) });
    dispatch({ type: "SET_STATE", patch: { contextMenu: null } });
  }, [stateRef, dispatch]);

  const setNodeType = useCallback((nid: string, type: PedigreeNode["type"]) => {
    const selected = stateRef.current.selectedIds;
    const targets = selected.has(nid) ? selected : new Set([nid]);
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withNodeType(p, targets, type) });
    dispatch({ type: "SET_STATE", patch: { contextMenu: null } });
  }, [stateRef, dispatch]);

  const setNodeColor = useCallback((nid: string, color: string | undefined) => {
    const selected = stateRef.current.selectedIds;
    const targets = selected.has(nid) ? selected : new Set([nid]);
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withNodeColor(p, targets, color) });
  }, [stateRef, dispatch]);

  return { toggleNodeProp, setNodeType, setNodeColor };
}
