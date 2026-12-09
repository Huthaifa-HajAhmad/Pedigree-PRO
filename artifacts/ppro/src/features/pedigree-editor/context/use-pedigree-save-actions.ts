import { queryKeys } from "@workspace/api-client-react";
import { computeHash as cryptoComputeHash } from "@workspace/crypto";
import { useCallback, type MutableRefObject } from "react";
import { createCommitSaveVersion } from "./commit-save-version";
import type { PedigreeEditorAction, PedigreeEditorState } from "./types";
import type { EditorData } from "./use-editor-data";
import { signVersionFields } from "./version-signing";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { toast } from "@/hooks/use-toast";
import { generateThumbnail } from "@/lib/generate-thumbnail";

interface SaveActionDeps {
  id: number;
  state: PedigreeEditorState;
  stateRef: MutableRefObject<PedigreeEditorState>;
  dispatch: (action: PedigreeEditorAction) => void;
  data: EditorData;
  clearDraft: () => void;
}

/** Saves the canvas as a version: automatic checkpoints, and the save dialog's save. */
export function usePedigreeSaveActions({ id, state, stateRef, dispatch, data, clearDraft }: SaveActionDeps) {
  const { queryClient, profiles, saveVersionMutation } = data;

  const backgroundSaveVersion = useCallback(async (label: string, customCanvas?: CanvasData) => {
    try {
      const targetCanvas = customCanvas ?? stateRef.current.canvas;
      const t = generateThumbnail(targetCanvas);
      const canvasData = JSON.stringify(targetCanvas);
      const canvasHash = cryptoComputeHash(canvasData);
      const signed = await signVersionFields(profiles, canvasHash);
      await saveVersionMutation.mutateAsync({
        pedigreeId: id,
        input: {
          canvas_data: canvasData,
          canvas_hash: canvasHash,
          label,
          thumbnail: t,
          saver_key: signed.saverKey,
          saver_signature: signed.saverSignature
        }
      });
      clearDraft();
      queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) });
    } catch (e) {
      console.error("Auto-checkpoint save failed", e);
      toast({ title: "Checkpoint not saved", description: "The automatic checkpoint could not be saved. Try saving a version manually.", variant: "destructive" });
    }
  }, [id, queryClient, saveVersionMutation, clearDraft]);

  /** Opens the save dialog with a default session label. */
  const handleSaveVersion = () => dispatch({ type: "SET_STATE", patch: { sessionLabel: `Session · ${state.canvas.nodes.length} node${state.canvas.nodes.length !== 1 ? "s" : ""} · ${new Date().toLocaleDateString()}`, showSaveModal: true } });

  const commitSaveVersion = createCommitSaveVersion({ id, state, dispatch, data, clearDraft });

  return { backgroundSaveVersion, handleSaveVersion, commitSaveVersion };
}
