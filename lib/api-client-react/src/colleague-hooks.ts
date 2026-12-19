import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Colleague } from "@workspace/browser-backend";
import { listColleagues, saveColleague } from "./backend-client";
import {
  acceptInvite,
  collectReply,
  createInvite,
  readInvite,
  removeColleague,
  type InviteReply,
} from "./colleague-invites";
import { queryKeys } from "./hooks";
import { getShareFragment } from "./share-fragment";

/** The relay allows 60 requests a minute, so open invites are not checked more often than this. */
const REPLY_CHECK_MS = 30_000;

export function useListColleagues() {
  return useQuery({ queryKey: queryKeys.colleagues, queryFn: () => listColleagues() });
}

function useColleagueMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.colleagues }),
  });
}

export const useCreateInvite = () => useColleagueMutation(createInvite);
export const useAcceptInvite = () => useColleagueMutation(acceptInvite);
export const useSaveColleague = () => useColleagueMutation(saveColleague);
export const useDeleteColleague = () => useColleagueMutation(removeColleague);

export function useInvite(token: string) {
  return useQuery({
    queryKey: queryKeys.invite(token),
    queryFn: () => readInvite(token, getShareFragment(token)),
    retry: false,
    staleTime: Infinity,
  });
}

/** Asks the relay for replies to my open invites, now and every 30 seconds while this is on screen. */
export function useInviteReplies(onAccepted: (reply: Extract<InviteReply, { status: "accepted" }>) => void) {
  const queryClient = useQueryClient();
  const { data: colleagues } = useListColleagues();
  const open = colleagues?.filter((colleague) => colleague.invite) ?? [];

  const collect = async (colleague: Colleague) => {
    const reply = await collectReply(colleague);
    if (reply.status === "accepted") {
      onAccepted(reply);
      void queryClient.invalidateQueries({ queryKey: queryKeys.colleagues });
    }
    return reply;
  };

  return useQuery({
    queryKey: [...queryKeys.inviteReplies, open.map((colleague) => colleague.id)],
    queryFn: () => Promise.all(open.map(collect)),
    enabled: open.length > 0,
    refetchInterval: REPLY_CHECK_MS,
    staleTime: 0,
    retry: false,
  });
}
