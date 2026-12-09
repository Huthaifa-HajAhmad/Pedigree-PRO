// Restores the database from the chosen backup, then clears the restore dialogs and refreshes the data.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { restoreDatabase } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useRestoreFlowState } from "@/pages/settings/backup/useRestoreFlowState";

interface UseBackupRestoreOptions {
  isDesktop: boolean;
  reloadSnapshots: () => Promise<void>;
}

export function useBackupRestore({ isDesktop, reloadSnapshots }: UseBackupRestoreOptions) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const flow = useRestoreFlowState();
  const [isRestoring, setIsRestoring] = useState(false);

  const executeRestore = async (backupDataOrPath: string, pass?: string) => {
    setIsRestoring(true);
    try {
      await restoreDatabase(backupDataOrPath, pass?.trim() || undefined);
      toast({ title: "Database Restored", description: "Clinic database successfully restored." });
      flow.setPassphraseModalOpen(false);
      flow.setConfirmModalOpen(false);
      flow.setPendingData(null);
      flow.setPendingDesktopPath(null);
      flow.setPassphrase("");
      await reloadSnapshots();
      queryClient.invalidateQueries();
    } catch (e) {
      toast({
        title: "Restore Failed",
        description: e instanceof Error ? e.message : "Invalid backup file or incorrect passphrase.",
        variant: "destructive",
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const submitPassphrase = () => {
    if (flow.pendingData) executeRestore(flow.pendingData, flow.passphrase);
  };

  const confirmRestore = () => {
    if (isDesktop && flow.pendingDesktopPath) {
      executeRestore(flow.pendingDesktopPath, undefined);
    } else if (flow.pendingData) {
      executeRestore(flow.pendingData, undefined);
    }
  };

  return { ...flow, isRestoring, submitPassphrase, confirmRestore };
}
