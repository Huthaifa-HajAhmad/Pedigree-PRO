import { useQueryClient } from "@tanstack/react-query";
import {
  useGetPedigree, useListPedigrees, useUpdatePedigree, useListVersions,
  useSaveVersion, useRestoreVersion, useDeleteVersion, useListProfiles, useDeletePedigree,
} from "@workspace/api-client-react";
import { useRef } from "react";

/** Server data for one pedigree, and the mutations that change it. */
export function useEditorData(id: number) {
  const queryClient = useQueryClient();
  const { data: pedigree } = useGetPedigree(id);
  const { data: allPedigrees } = useListPedigrees();
  const { data: versions, isLoading: versionsLoading } = useListVersions(id);
  const { data: profiles } = useListProfiles();
  const updatePedigree = useUpdatePedigree();
  const deletePedigree = useDeletePedigree();
  const saveVersionMutation = useSaveVersion();
  const restoreVersionMutation = useRestoreVersion();
  const deleteVersionMutation = useDeleteVersion();
  // The version id the user picked last. A slower earlier load is then ignored.
  const previewRequestRef = useRef<number | null>(null);
  return {
    queryClient, pedigree, allPedigrees, versions, versionsLoading, profiles,
    updatePedigree, deletePedigree, saveVersionMutation, restoreVersionMutation, deleteVersionMutation,
    previewRequestRef,
  };
}

export type EditorData = ReturnType<typeof useEditorData>;
