// Revokes the current share link on the relay, so the link stops working, and tracks the result for the dialog.
import { useState } from "react";
import type { ActiveShareRecord } from "@/components/share/activeShareStorage";

export function useRevokeShare(shareData: ActiveShareRecord | null, forgetShare: () => void) {
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const revoke = async () => {
    if (!shareData) return;
    setIsRevoking(true);
    setRevokeError(null);
    try {
      const { relayRevoke } = await import("@workspace/api-client-react");
      await relayRevoke(shareData.token, shareData.revokeToken);
      forgetShare();
      setRevokeSuccess(true);
    } catch (err) {
      console.error("Revocation failed", err);
      setRevokeError("Unable to revoke share link. Please verify your network connection or try again.");
    } finally {
      setIsRevoking(false);
    }
  };

  const clearStatus = () => {
    setRevokeSuccess(false);
    setRevokeError(null);
  };

  return { isRevoking, revokeSuccess, revokeError, revoke, clearStatus };
}
