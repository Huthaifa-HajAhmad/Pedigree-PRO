/** React Query hooks for saved pedigree versions: list, save, restore and delete. */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listVersions,
  saveVersion,
  restoreVersion,
  deleteVersion,
} from "../backend-client/versions";
import type { SaveVersionInput } from "../backend-client/versions";
import { queryKeys } from "./query-keys";

export function useListVersions(pedigreeId: number) {
  return useQuery({
    queryKey: queryKeys.versions(pedigreeId),
    queryFn: () => listVersions(pedigreeId),
    enabled: !!pedigreeId,
  });
}

export function useSaveVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pedigreeId,
      input,
    }: {
      pedigreeId: number;
      input: SaveVersionInput;
    }) => saveVersion(pedigreeId, input),
    onSuccess: (_, { pedigreeId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.versions(pedigreeId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigree(pedigreeId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useRestoreVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pedigreeId,
      versionId,
      creatorSignature,
    }: {
      pedigreeId: number;
      versionId: number;
      creatorSignature?: string | null;
    }) => restoreVersion(pedigreeId, versionId, creatorSignature),
    onSuccess: (_, { pedigreeId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigree(pedigreeId) });
    },
  });
}

export function useDeleteVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      pedigreeId,
      versionId,
    }: {
      pedigreeId: number;
      versionId: number;
    }) => deleteVersion(pedigreeId, versionId),
    onSuccess: (_, { pedigreeId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.versions(pedigreeId) });
    },
  });
}
