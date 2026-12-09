import { useQueryClient } from "@tanstack/react-query";
import { useCreatePedigree, queryKeys, signCanvasHash, type LocalProfile } from "@workspace/api-client-react";
import { computeHash } from "@workspace/crypto";
import { useCallback } from "react";
import type { PedigreeEditorContextValue } from "@/features/pedigree-editor/context/types";
import type { useToast } from "@/hooks/use-toast";

type ToastFn = ReturnType<typeof useToast>["toast"];

interface CreatePedigreeDeps {
  ops: PedigreeEditorContextValue["ops"];
  profiles: PedigreeEditorContextValue["profiles"];
  navigate: (to: string) => void;
  toast: ToastFn;
}

/** Who creates the pedigree: the first profile's key, plus a signature over the canvas when a profile exists. */
async function creatorFor(activeProfile: LocalProfile | null | undefined, canvasHash: string) {
  const signed = activeProfile ? await signCanvasHash(activeProfile.id, canvasHash) : null;
  return {
    creator_key: signed?.publicKey ?? activeProfile?.public_key ?? "",
    creator_signature: signed?.signature ?? null,
  };
}

/** Creates an empty pedigree, opens it in a new tab, and navigates to it. */
export function useCreatePedigreeAction({ ops, profiles, navigate, toast }: CreatePedigreeDeps) {
  const createPedigree = useCreatePedigree();
  const queryClient = useQueryClient();

  return useCallback(async () => {
    const canvasData = JSON.stringify({ nodes: [], edges: [], annotations: [] });
    const canvasHash = computeHash(canvasData);
    const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
    try {
      const creator = await creatorFor(activeProfile, canvasHash);
      const pedigreeObj = await createPedigree.mutateAsync({
        title: "New Pedigree",
        canvas_data: canvasData,
        canvas_hash: canvasHash,
        ...creator,
      });
      if (!pedigreeObj?.id) return;
      queryClient.setQueryData(queryKeys.pedigree(pedigreeObj.id), pedigreeObj);
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      ops.openTab(pedigreeObj.id, pedigreeObj.title);
      navigate(`/pedigrees/${pedigreeObj.id}`);
    } catch (err) {
      console.error("Failed to create pedigree:", err);
      toast({
        title: "Failed to Create Pedigree",
        description: "Unable to create a new pedigree. Check your profile key and local database, then try again.",
        variant: "destructive",
      });
    }
  }, [createPedigree, queryClient, ops, navigate, toast]);
}
