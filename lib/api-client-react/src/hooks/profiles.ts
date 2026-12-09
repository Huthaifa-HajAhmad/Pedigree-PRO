/** React Query hooks for local profiles: list, create, switch, edit and delete. */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  listProfiles,
  createProfile,
  switchProfile,
  deleteProfile,
  updateProfile,
} from "../backend-client/profiles";
import type { CreateProfileInput } from "../backend-client/profiles";
import { queryKeys } from "./query-keys";

export function useListProfiles() {
  return useQuery({
    queryKey: queryKeys.profiles,
    queryFn: () => listProfiles(),
  });
}

export function useCreateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProfileInput) => createProfile(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
    onError: (error) => {
      console.error("[useCreateProfile] Error:", error instanceof Error ? error.message : String(error));
    },
  });
}

export function useDeleteProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profileId: string) => deleteProfile(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useSwitchProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (profileId: string) => switchProfile(profileId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; display_name: string; role_label: string }) => updateProfile(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
    onError: (error) => {
      console.error("[useUpdateProfile] Error:", error instanceof Error ? error.message : String(error));
    },
  });
}
