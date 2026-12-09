import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { withBulkFields, withNodeFields, withoutNodes } from "../utils/node-mutations";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

/** Deletes the selection, and edits the fields of the selected person or of every selected person. */
export function useSelectedNodeActions(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  dispatch: (action: PedigreeEditorAction) => void,
) {
  const deleteSelected = useCallback(() => {
    const ids = stateRef.current.selectedIds; if (!ids.size) return;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withoutNodes(p, ids) });
    dispatch({ type: "SET_STATE", patch: { selectedIds: new Set(), selectedAnnotationId: null } });
  }, [stateRef, dispatch]);

  const updateSelectedNode = useCallback((u: Partial<PedigreeNode>) => {
    const sids = stateRef.current.selectedIds; if (sids.size !== 1) return;
    const id = [...sids][0]; if (!id) return;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withNodeFields(p, id, u) });
  }, [stateRef, dispatch]);

  const bulkUpdate = useCallback((u: Partial<PedigreeNode> | ((node: PedigreeNode) => Partial<PedigreeNode>)) => {
    const ids = stateRef.current.selectedIds; if (!ids.size) return;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => withBulkFields(p, ids, u) });
  }, [stateRef, dispatch]);

  return { deleteSelected, updateSelectedNode, bulkUpdate };
}
