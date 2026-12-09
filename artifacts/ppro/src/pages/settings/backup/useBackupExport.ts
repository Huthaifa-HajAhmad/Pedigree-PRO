// Creates a database backup: a file download in the browser, or a snapshot file on desktop.
import { useState } from "react";
import { backupDatabase } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

function downloadBackupJson(json: string) {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `pedigree_pro_backup_${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface UseBackupExportOptions {
  isDesktop: boolean;
  /** Called after a backup is created, so the "make a new backup" notice can clear. */
  onExported: () => void;
}

export function useBackupExport({ isDesktop, onExported }: UseBackupExportOptions) {
  const { toast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const exportBackup = async () => {
    setIsExporting(true);
    try {
      if (isDesktop) {
        const path = await backupDatabase();
        toast({ title: "Backup Created", description: `Database snapshot saved: ${path || "local data folder"}` });
      } else {
        const json = await backupDatabase(passphrase.trim() || undefined);
        downloadBackupJson(json);
        toast({ title: "Backup Exported", description: "Encrypted database backup downloaded." });
      }
      setModalOpen(false);
      setPassphrase("");
      onExported();
    } catch (e) {
      toast({
        title: "Backup Failed",
        description: e instanceof Error ? e.message : "Failed to create database backup",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  // The "Export Backup" card clears the passphrase field before it opens the dialog.
  const startExport = () => {
    if (isDesktop) {
      exportBackup();
    } else {
      setPassphrase("");
      setModalOpen(true);
    }
  };

  // The "create a new backup" notice opens the dialog without clearing the field, as it always has.
  const openExportModal = () => (isDesktop ? exportBackup() : setModalOpen(true));

  return { modalOpen, setModalOpen, passphrase, setPassphrase, isExporting, exportBackup, startExport, openExportModal };
}
