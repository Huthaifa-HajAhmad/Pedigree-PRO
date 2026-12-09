import { useCallback } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "../context/types";
import { alignNodes, distributeNodes } from "../utils/alignment-math";

export function usePedigreeAlignment(
  stateRef: React.MutableRefObject<PedigreeEditorState>,
  dispatch: (action: PedigreeEditorAction) => void
) {
  const alignSelected = useCallback((axis: "x" | "y") => {
    const ids = stateRef.current.selectedIds; if (ids.size < 2) return;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => alignNodes(p, ids, axis) });
  }, [stateRef, dispatch]);

  const distributeSelected = useCallback((axis: "x" | "y") => {
    const ids = stateRef.current.selectedIds; if (ids.size < 3) return;
    dispatch({ type: "UPDATE_CANVAS", updater: (p) => distributeNodes(p, ids, axis) });
  }, [stateRef, dispatch]);

  return { alignSelected, distributeSelected };
}
