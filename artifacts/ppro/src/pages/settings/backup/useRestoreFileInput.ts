// Turns a chosen restore file into a backup to restore: a desktop file path, or the text of a browser file.
import type { ChangeEvent } from "react";
import { useToast } from "@/hooks/use-toast";

const ENCRYPTED_BACKUP_VERSION = "ppro-encrypted-backup-v2";

function isEncryptedBackup(content: string): boolean {
  try {
    return JSON.parse(content).v === ENCRYPTED_BACKUP_VERSION;
  } catch {
    return false;
  }
}

interface UseRestoreFileInputOptions {
  onDesktopPathChosen: (path: string) => void;
  onBrowserBackupRead: (content: string, encrypted: boolean) => void;
}

export function useRestoreFileInput({ onDesktopPathChosen, onBrowserBackupRead }: UseRestoreFileInputOptions) {
  const { toast } = useToast();

  const chooseDesktopFile = async () => {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const selected = await open({
        filters: [{ name: "Database Backup", extensions: ["db", "sqlite", "sqlite3"] }],
        multiple: false,
      });
      if (selected && typeof selected === "string") {
        onDesktopPathChosen(selected);
      }
    } catch (err) {
      toast({
        title: "File Selection Failed",
        description: err instanceof Error ? err.message : "Failed to open file dialog",
        variant: "destructive",
      });
    }
  };

  const selectBrowserFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (!content) return;
      onBrowserBackupRead(content, isEncryptedBackup(content));
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return { chooseDesktopFile, selectBrowserFile };
}
