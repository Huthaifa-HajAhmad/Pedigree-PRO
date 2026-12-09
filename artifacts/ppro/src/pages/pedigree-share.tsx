import { useParams } from "wouter";
import { useState, useCallback, useEffect } from "react";
import { useGetSharedPedigree, getShareFragment } from "@workspace/api-client-react";
import { ShareLoading, ShareFailure } from "@/pages/pedigree-share/ShareStatusScreens";
import { SharedPedigreeView } from "@/pages/pedigree-share/SharedPedigreeView";

export default function PedigreeShare() {
  const { token } = useParams<{ token: string }>();
  const [retryKey, setRetryKey] = useState(0);

  const { data: pedigree, isLoading, isError, refetch } = useGetSharedPedigree(token ?? "");

  // Auto-scrub key fragment from URL after successful decryption/load to protect against history/tab leaking.
  // `getShareFragment()` caches the fragment in memory first so "Save to My Pedigrees" still has the
  // decryption material after the address bar has been cleaned.
  useEffect(() => {
    if (pedigree && !pedigree.decryptError && typeof window !== "undefined" && window.location.hash) {
      getShareFragment();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [pedigree]);

  const handleRetry = useCallback(() => {
    setRetryKey((k) => k + 1);
    refetch();
  }, [refetch]);

  if (isLoading) return <ShareLoading />;

  if (isError || !pedigree || pedigree.decryptError) {
    return <ShareFailure key={retryKey} pedigree={pedigree} isError={isError} onRetry={handleRetry} />;
  }

  return <SharedPedigreeView token={token ?? ""} pedigree={pedigree} />;
}
