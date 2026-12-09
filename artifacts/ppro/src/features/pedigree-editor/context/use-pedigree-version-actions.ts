import { queryKeys, signCanvasHash, getVersion } from "@workspace/api-client-react";
import { computeHash as cryptoComputeHash } from "@workspace/crypto";
import { useCallback, type MutableRefObject } from "react";
import type { PedigreeEditorAction } from "./types";
import type { EditorData } from "./use-editor-data";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { parseCanvas } from "@/features/pedigree-editor/utils/canvas-parse";
import { toast } from "@/hooks/use-toast";

interface VersionActionDeps {
  id: number;
  data: EditorData;
  dispatch: (action: PedigreeEditorAction) => void;
  openConfirm: (title: string, message: string, onConfirm: () => void, variant?: "default" | "destructive") => void;
  skipLiveLayoutRef: MutableRefObject<boolean>;
  initialSyncDoneRef: MutableRefObject<boolean>;
  handleRestoreDraft: (
    onCanvas: (canvas: CanvasData) => void,
    onHistory: (history: CanvasData[]) => void,
    onFuture: (future: CanvasData[]) => void,
  ) => void;
}

// Signs the restored canvas with the active profile's key, but only when that profile
// created this pedigree. Any other profile gets null, so the restore clears the signature.
async function creatorSignatureForRestore(
  profiles: EditorData["profiles"],
  pedigree: EditorData["pedigree"],
  canvasData: string,
): Promise<string | null> {
  const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
  if (!activeProfile || !pedigree) return null;
  const signed = await signCanvasHash(activeProfile.id, cryptoComputeHash(canvasData));
  if (!signed || signed.publicKey !== pedigree.creator_key) return null;
  return signed.signature;
}

/** Deletes, previews, restores saved versions, and restores the unsaved draft. */
export function usePedigreeVersionActions({
  id, data, dispatch, openConfirm, skipLiveLayoutRef, initialSyncDoneRef, handleRestoreDraft,
}: VersionActionDeps) {
  const { queryClient, profiles, pedigree, deleteVersionMutation, restoreVersionMutation, previewRequestRef } = data;

  const handleDeleteVersion = (versionId: number) => { openConfirm("Delete Version", "Delete this saved session? This cannot be undone.", () => { deleteVersionMutation.mutate({ pedigreeId: id, versionId }, { onSuccess: () => { queryClient.invalidateQueries({ queryKey: queryKeys.versions(id) }); } }); }, "destructive"); };

  const handlePreviewVersion = (versionId: number) => {
    previewRequestRef.current = versionId;
    queryClient.fetchQuery({ queryKey: queryKeys.versionDetail(id, versionId), queryFn: () => getVersion(id, versionId) })
      .then((version) => {
        // Skip a load that finished after the user picked another version.
        if (previewRequestRef.current !== versionId) return;
        dispatch({ type: "ENTER_PREVIEW", canvas: parseCanvas(version.canvas_data), versionId });
      })
      .catch((error: unknown) => console.error("[handlePreviewVersion] Could not load version:", error));
  };

  const handleRestoreVersion = (vid: number) => {
    openConfirm("Restore Version", "Restore this version? Current canvas will be replaced.", async () => {
      let creatorSignature: string | null;
      try {
        const version = await queryClient.fetchQuery({ queryKey: queryKeys.versionDetail(id, vid), queryFn: () => getVersion(id, vid) });
        creatorSignature = await creatorSignatureForRestore(profiles, pedigree, version.canvas_data);
      } catch {
        // The version or the profile key could not be read. Restoring now would store an unsigned canvas.
        toast({ title: "Version not restored", description: "The saved version or your profile key could not be read.", variant: "destructive" });
        return;
      }
      restoreVersionMutation.mutate({ pedigreeId: id, versionId: vid, creatorSignature }, { onSuccess: (d) => { const cd = (d as { canvas_data?: string | null }).canvas_data; if (cd) { skipLiveLayoutRef.current = true; dispatch({ type: "SET_CANVAS", canvas: parseCanvas(cd) }); } initialSyncDoneRef.current = true; queryClient.setQueryData(queryKeys.pedigree(id), d); dispatch({ type: "SET_STATE", patch: { showVersions: false, isPreviewMode: false, liveCanvasCache: null, showVisualDiff: false, previewVersionId: null } }); } }); });
  };

  const onRestoreDraft = useCallback(() => {
    skipLiveLayoutRef.current = true;
    handleRestoreDraft(
      (canvas: CanvasData) => dispatch({ type: "SET_CANVAS", canvas }),
      (history: CanvasData[]) => dispatch({ type: "SET_STATE", patch: { history } }),
      (future: CanvasData[]) => dispatch({ type: "SET_STATE", patch: { future } }),
    );
  }, [handleRestoreDraft, dispatch, skipLiveLayoutRef]);

  return { handleDeleteVersion, handlePreviewVersion, handleRestoreVersion, onRestoreDraft };
}
