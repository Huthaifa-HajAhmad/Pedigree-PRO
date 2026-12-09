// Status notice shown after a key rotation, asking the user to make a new backup with the new key.
import { Button } from "@/components/ui/button";

interface RotationBackupNoticeProps {
  isDesktop: boolean;
  onCreateBackup: () => void;
}

export function RotationBackupNotice({ isDesktop, onCreateBackup }: RotationBackupNoticeProps) {
  return (
    <div role="status" className="p-3 rounded-lg border border-warning/30 bg-warning/5 flex items-center justify-between gap-3">
      <p className="text-[11px] text-muted-foreground">
        {isDesktop
          ? "Your database key was rotated. Backups in the app's data folder were re-encrypted. Create a new backup now to keep a copy made with the new key."
          : "Your database key was rotated. Backups made without a passphrase before this rotation will not open. Create a new backup now."}
      </p>
      <Button
        type="button"
        size="sm"
        onClick={onCreateBackup}
        className="text-xs flex-shrink-0"
      >
        Create a new backup now
      </Button>
    </div>
  );
}
