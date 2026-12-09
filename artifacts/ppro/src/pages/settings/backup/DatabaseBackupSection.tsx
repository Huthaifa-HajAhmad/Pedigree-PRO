// The Database Backup & Disaster Recovery card: backups, restores, the safety snapshot and key rotation.
import { Database } from "lucide-react";
import { detectApiMode } from "@workspace/api-client-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { BackupExportCard } from "@/pages/settings/backup/BackupExportCard";
import { BackupRestoreCard } from "@/pages/settings/backup/BackupRestoreCard";
import { SafetySnapshotNotice } from "@/pages/settings/backup/SafetySnapshotNotice";
import { KeyRotationRow } from "@/pages/settings/backup/KeyRotationRow";
import { RotationBackupNotice } from "@/pages/settings/backup/RotationBackupNotice";
import { BackupDialogs } from "@/pages/settings/backup/BackupDialogs";
import { useSafetySnapshots } from "@/pages/settings/backup/useSafetySnapshots";
import { useSnapshotRecovery } from "@/pages/settings/backup/useSnapshotRecovery";
import { useBackupExport } from "@/pages/settings/backup/useBackupExport";
import { useBackupRestore } from "@/pages/settings/backup/useBackupRestore";
import { useRestoreFileInput } from "@/pages/settings/backup/useRestoreFileInput";
import { useKeyRotation } from "@/pages/settings/backup/useKeyRotation";

export function DatabaseBackupSection() {
  const isDesktop = detectApiMode() === "tauri";
  const { snapshots, reload: reloadSnapshots } = useSafetySnapshots();
  const recovery = useSnapshotRecovery(reloadSnapshots);
  const rotation = useKeyRotation();
  const exporter = useBackupExport({ isDesktop, onExported: rotation.clearBackupPending });
  const restore = useBackupRestore({ isDesktop, reloadSnapshots });
  const fileInput = useRestoreFileInput({
    onDesktopPathChosen: restore.openDesktopConfirm,
    onBrowserBackupRead: restore.openBrowserBackup,
  });

  return (
    <>
      <PanelSection title="Database Backup & Disaster Recovery" icon={<Database className="w-3.5 h-3.5 text-primary" />}>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Create portable encrypted snapshots of your complete clinic database, restore previous backups, or rotate local storage keys.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <BackupExportCard isDesktop={isDesktop} onStart={exporter.startExport} />
            <BackupRestoreCard
              isDesktop={isDesktop}
              onDesktopRestore={fileInput.chooseDesktopFile}
              onBrowserFile={fileInput.selectBrowserFile}
            />
          </div>

          {snapshots.length > 0 && (
            <SafetySnapshotNotice snapshot={snapshots[0]!} onRecover={() => recovery.openRecover(snapshots[0]!)} />
          )}

          <KeyRotationRow isDesktop={isDesktop} onRotate={() => rotation.setConfirmOpen(true)} />

          {rotation.backupPending && (
            <RotationBackupNotice isDesktop={isDesktop} onCreateBackup={exporter.openExportModal} />
          )}
        </div>
      </PanelSection>

      <BackupDialogs isDesktop={isDesktop} exporter={exporter} restore={restore} recovery={recovery} rotation={rotation} />
    </>
  );
}
