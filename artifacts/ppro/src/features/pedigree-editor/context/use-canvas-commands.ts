import { useCallback, type MutableRefObject } from "react";
import type { PedigreeEditorAction, PedigreeEditorState } from "./types";
import { useLabelCommands } from "./use-label-commands";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { LayoutConflict } from "@/lib/layout-bounds";

type Dispatch = (action: PedigreeEditorAction) => void;

/** Commands that change the canvas, undo and redo, the confirm dialog, and twin-select mode. */
export function useCanvasCommands(
  stateRef: MutableRefObject<PedigreeEditorState>,
  dispatch: Dispatch,
  skipLiveLayoutRef: MutableRefObject<boolean>,
) {
  const updateCanvas = useCallback((updater: (prev: CanvasData) => CanvasData | LayoutConflict, opts?: { skipHistory?: boolean }) => {
    dispatch({ type: "UPDATE_CANVAS", updater, pushHistory: !opts?.skipHistory });
  }, [dispatch]);

  const undo = useCallback(() => {
    skipLiveLayoutRef.current = true;
    dispatch({ type: "UNDO" });
  }, [dispatch, skipLiveLayoutRef]);

  const redo = useCallback(() => {
    skipLiveLayoutRef.current = true;
    dispatch({ type: "REDO" });
  }, [dispatch, skipLiveLayoutRef]);

  const { bakeEmptyLabels, bakeAllLabels } = useLabelCommands(dispatch);

  const openConfirm = useCallback((title: string, message: string, onConfirm: () => void, variant?: "default" | "destructive") => {
    dispatch({
      type: "SET_STATE",
      patch: {
        confirmOpen: true,
        confirmProps: { title, message, variant: variant ?? "default", onConfirm }
      }
    });
  }, [dispatch]);

  const toggleTwinSelectMode = useCallback(() => {
    const s = stateRef.current;
    if (s.twinSelectMode) {
      dispatch({ type: "SET_STATE", patch: { twinSelectMode: false, twinCandidateIds: new Set<string>() } });
    } else {
      dispatch({ type: "SET_STATE", patch: { twinSelectMode: true, twinCandidateIds: new Set<string>() } });
    }
  }, [stateRef, dispatch]);

  const clearTwinCandidates = useCallback(() => {
    dispatch({ type: "SET_STATE", patch: { twinCandidateIds: new Set<string>() } });
  }, [dispatch]);

  return {
    updateCanvas, undo, redo, bakeEmptyLabels, bakeAllLabels, openConfirm, toggleTwinSelectMode, clearTwinCandidates,
  };
}
