import { useCallback, useEffect, useState } from "react";

/** The subset of the `useListProfiles` query the first-run gate depends on. */
export interface ProfilesQueryLike {
  data: readonly unknown[] | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
}

export type FirstRunView = "loading" | "setup" | "error" | "app";

/**
 * Decides whether the app shows first-run setup, the workspace, a loader, or a
 * startup error.
 *
 * - Setup stays up after a profile is created (`onCreated`) until the clinician
 *   chooses "Open workspace" (`onComplete`), even though creating the profile
 *   refreshes the list underneath it.
 * - If "Open workspace" wins the race against that refresh, show a loader
 *   rather than re-opening setup.
 * - A failed profile read is an error with a retry, never first-run setup, so an
 *   existing clinician is not pushed into creating a duplicate profile.
 */
export function useFirstRunGate(query: ProfilesQueryLike) {
  const [justCreated, setJustCreated] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const hasProfiles = (query.data?.length ?? 0) > 0;
  const { refetch } = query;

  useEffect(() => {
    if (hasProfiles) setFinishing(false);
  }, [hasProfiles]);

  const onCreated = useCallback(() => setJustCreated(true), []);
  const onComplete = useCallback(() => {
    setFinishing(true);
    setJustCreated(false);
    void refetch();
  }, [refetch]);
  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  let view: FirstRunView;
  if (justCreated) view = "setup";
  else if (query.isLoading || (finishing && !hasProfiles && !query.isError)) view = "loading";
  else if (query.isError && !hasProfiles) view = "error";
  else view = hasProfiles ? "app" : "setup";

  return { view, onCreated, onComplete, retry };
}
