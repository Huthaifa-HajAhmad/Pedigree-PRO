/** React Query hooks for pedigrees (CRUD) and for importing and exporting .ppro files. */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listPedigrees,
  getPedigree,
  createPedigree,
  updatePedigree,
  deletePedigree,
  exportPedigreePpro,
  importPedigreeNative,
} from "../backend-client/pedigrees";
import type { CreatePedigreeInput } from "../backend-client/pedigrees";
import { queryKeys } from "./query-keys";

export function useListPedigrees(params?: { patientId?: number; search?: string }) {
  return useQuery({
    queryKey: [...queryKeys.pedigrees, params?.patientId, params?.search],
    queryFn: () => listPedigrees(params?.patientId, params?.search),
    refetchOnMount: true,
  });
}

export function useGetPedigree(id: number) {
  return useQuery({
    queryKey: queryKeys.pedigree(id),
    queryFn: () => getPedigree(id),
    enabled: !!id,
  });
}

export function useCreatePedigree() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePedigreeInput) => createPedigree(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
    onError: (error) => {
      console.error("[useCreatePedigree] Error:", error instanceof Error ? error.message : String(error));
    },
  });
}

export function useUpdatePedigree() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<CreatePedigreeInput> }) =>
      updatePedigree(id, input),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigree(id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useDeletePedigree() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deletePedigree(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useExportPedigreePpro() {
  return useMutation({
    mutationFn: ({ pedigreeId, exporterKey }: { pedigreeId: number; exporterKey: string }) =>
      exportPedigreePpro(pedigreeId, exporterKey),
  });
}

export function useImportPedigreeNative() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ path, importerKey }: { path: string; importerKey: string }) =>
      importPedigreeNative(path, importerKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}
