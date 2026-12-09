// Runs the Recover Snapshot action: remembers the chosen snapshot, its confirm dialog, and the restore call.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { restoreSafetySnapshot, type SafetySnapshot } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useSnapshotRecovery(reloadSnapshots: () => Promise<void>) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState<SafetySnapshot | null>(null);
  const [isRecovering, setIsRecovering] = useState(false);

  const openRecover = (snapshot: SafetySnapshot) => {
    setSelectedSnapshot(snapshot);
    setConfirmOpen(true);
  };

  const recover = async (snapshot: SafetySnapshot) => {
    setIsRecovering(true);
    try {
      await restoreSafetySnapshot(snapshot.id);
      toast({ title: "Snapshot Recovered", description: "Database rolled back to pre-restore state." });
      setConfirmOpen(false);
      setSelectedSnapshot(null);
      await reloadSnapshots();
      queryClient.invalidateQueries();
    } catch (e) {
      toast({
        title: "Recovery Failed",
        description: e instanceof Error ? e.message : "Failed to recover safety snapshot.",
        variant: "destructive",
      });
    } finally {
      setIsRecovering(false);
    }
  };

  return { confirmOpen, setConfirmOpen, selectedSnapshot, isRecovering, openRecover, recover };
}
