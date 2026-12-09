import { queryKeys } from "@workspace/api-client-react";
import { computeHash as cryptoComputeHash } from "@workspace/crypto";
import type { PedigreeEditorAction, PedigreeEditorState } from "./types";
import type { EditorData } from "./use-editor-data";
import { signVersionFields } from "./version-signing";
import { toast } from "@/hooks/use-toast";
import { generateThumbnail } from "@/lib/generate-thumbnail";

interface CommitSaveDeps {
  id: number;
  state: PedigreeEditorState;
  dispatch: (action: PedigreeEditorAction) => void;
  data: EditorData;
  clearDraft: () => void;
}

/** Builds the save dialog's save. It signs the version, then saves it and closes the dialog. */
export function createCommitSaveVersion({ id, state, dispatch, data, clearDraft }: CommitSaveDeps) {
  const { queryClient, profiles, saveVersionMutation } = data;

  return async () => {
    const t = generateThumbnail(state.canvas);
    const canvasData = JSON.stringify(state.canvas);
    const canvasHash = cryptoComputeHash(canvasData);
    let signed: Awaited<ReturnType<typeof signVersionFields>>;
    try {
      signed = await signVersionFields(profiles, canvasHash);
    } catch {
      // The key exists but could not be read. Saving now would store an unsigned version.
      toast({ title: "Version not saved", description: "Your profile key could not be read, so the version was not saved.", variant: "destructive" });
      return;
    }
    saveVersionMutation.mutate(
      {
        pedigreeId: id,
        input: {
          canvas_data: canvasData,
          canvas_hash: canvasHash,
          label: state.sessionLabel || null,
          thumbnail: t,
          saver_key: signed.saverKey,
          saver_signature: signed.saverSignature,
        },
      },
      {
        onSuccess: () => {
          clearDraft();
          queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) });
          dispatch({ type: "SET_STATE", patch: { showSaveModal: false, sessionLabel: "" } });
        },
      }
    );
  };
}
