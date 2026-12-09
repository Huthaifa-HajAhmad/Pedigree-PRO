// Keeps the pedigree's current share link in state, restored from storage when the share dialog opens.
import { useEffect, useState } from "react";
import { loadActiveShare, removeActiveShare, type ActiveShareRecord } from "@/components/share/activeShareStorage";

export function useActiveShare(pedigreeId: number) {
  const storageKey = `ppro:active_share:${pedigreeId}`;
  const [shareData, setShareData] = useState<ActiveShareRecord | null>(null);

  // Restore active unexpired share from local storage on mount
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const restored = await loadActiveShare(storageKey);
      if (cancelled || !restored) return;
      setShareData(restored);
    })();
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  const forgetShare = () => {
    removeActiveShare(storageKey);
    setShareData(null);
  };

  return { storageKey, shareData, setShareData, forgetShare };
}
