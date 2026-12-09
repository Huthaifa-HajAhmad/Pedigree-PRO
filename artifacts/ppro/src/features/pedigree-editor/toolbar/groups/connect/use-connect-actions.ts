import type { ConnectActionsInput } from "@/features/pedigree-editor/toolbar/groups/connect/connect-types";
import { useLinkActions } from "@/features/pedigree-editor/toolbar/groups/connect/use-link-actions";
import { useTwinActions } from "@/features/pedigree-editor/toolbar/groups/connect/use-twin-actions";

export type { LinkMode, ConnectActionsInput } from "@/features/pedigree-editor/toolbar/groups/connect/connect-types";

/** The click handlers and open/closed state behind the connect buttons. */
export function useConnectActions(input: ConnectActionsInput) {
  const links = useLinkActions(input);
  const twins = useTwinActions(input);
  return { ...links, ...twins };
}
