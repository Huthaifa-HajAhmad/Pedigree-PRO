import { useReducer, useRef, useCallback } from "react";
import { pedigreeEditorReducer } from "./reducer";
import { INITIAL_STATE, type PedigreeEditorAction } from "./types";
import { useEditorData } from "./use-editor-data";
import { useEditorRefs } from "./use-editor-refs";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { usePedigreeDraft } from "@/hooks/use-pedigree-draft";

/** The reducer state, the shared dispatch, server data, refs and the draft. Everything else builds on this. */
export function useEditorCore(id: number) {
  const data = useEditorData(id);
  const [state, rawDispatch] = useReducer(pedigreeEditorReducer, INITIAL_STATE);
  const stateRef = useRef(state);
  stateRef.current = state;

  const { config } = useCanvasConfig();
  const configRef = useRef(config);
  configRef.current = config;

  const refs = useEditorRefs(id, state.canvas);
  const { skipLiveLayoutRef } = refs;
  const dispatch = useCallback((action: PedigreeEditorAction) => {
    if (
      action.type === "UNDO" ||
      action.type === "REDO" ||
      action.type === "SET_CANVAS" ||
      action.type === "ENTER_PREVIEW" ||
      action.type === "EXIT_PREVIEW"
    ) {
      skipLiveLayoutRef.current = true;
    }
    rawDispatch(action);
  }, [skipLiveLayoutRef]);

  const draft = usePedigreeDraft({
    id, pedigreeData: data.pedigree ?? null, canvasRef: refs.canvasRef, draftKeyRef: refs.draftKeyRef,
  });

  return { data, state, stateRef, config, configRef, refs, dispatch, draft };
}

export type EditorCore = ReturnType<typeof useEditorCore>;
