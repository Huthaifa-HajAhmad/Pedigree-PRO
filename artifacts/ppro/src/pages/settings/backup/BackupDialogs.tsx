// Places the backup, restore, recovery and key rotation dialogs, which are open only while the user is in one of those flows.
import { ExportPassphraseDialog } from "@/pages/settings/backup/ExportPassphraseDialog";
import { RestorePassphraseDialog } from "@/pages/settings/backup/RestorePassphraseDialog";
import { RestoreConfirmDialog } from "@/pages/settings/backup/RestoreConfirmDialog";
import { RecoverSnapshotDialog } from "@/pages/settings/backup/RecoverSnapshotDialog";
import { RotateKeyDialog } from "@/pages/settings/backup/RotateKeyDialog";
import type { useBackupExport } from "@/pages/settings/backup/useBackupExport";
import type { useBackupRestore } from "@/pages/settings/backup/useBackupRestore";
import type { useSnapshotRecovery } from "@/pages/settings/backup/useSnapshotRecovery";
import type { useKeyRotation } from "@/pages/settings/backup/useKeyRotation";

interface BackupDialogsProps {
  isDesktop: boolean;
  exporter: ReturnType<typeof useBackupExport>;
  restore: ReturnType<typeof useBackupRestore>;
  recovery: ReturnType<typeof useSnapshotRecovery>;
  rotation: ReturnType<typeof useKeyRotation>;
}

export function BackupDialogs({ isDesktop, exporter, restore, recovery, rotation }: BackupDialogsProps) {
  return (
    <>
      <ExportPassphraseDialog
        open={exporter.modalOpen}
        onOpenChange={exporter.setModalOpen}
        passphrase={exporter.passphrase}
        onPassphraseChange={exporter.setPassphrase}
        isExporting={exporter.isExporting}
        onSubmit={exporter.exportBackup}
      />
      <RestorePassphraseDialog restore={restore} />
      <RestoreConfirmDialog restore={restore} />
      <RecoverSnapshotDialog
        isDesktop={isDesktop}
        open={recovery.confirmOpen}
        onOpenChange={recovery.setConfirmOpen}
        snapshot={recovery.selectedSnapshot}
        isRecovering={recovery.isRecovering}
        onConfirm={() => recovery.selectedSnapshot && recovery.recover(recovery.selectedSnapshot)}
      />
      <RotateKeyDialog
        isDesktop={isDesktop}
        open={rotation.confirmOpen}
        onOpenChange={rotation.setConfirmOpen}
        isRotating={rotation.isRotating}
        onConfirm={rotation.rotate}
      />
    </>
  );
}
