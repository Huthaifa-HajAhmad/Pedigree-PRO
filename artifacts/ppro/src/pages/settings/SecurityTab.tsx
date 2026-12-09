// The Security & Encryption tab: encryption overview, database backup, key notes and erase-all.
import { EraseAllDataSection } from "@/components/shared/EraseAllDataSection";
import { EncryptionOverviewSection } from "@/pages/settings/EncryptionOverviewSection";
import { KeyProtectionSection } from "@/pages/settings/KeyProtectionSection";
import { DatabaseBackupSection } from "@/pages/settings/backup/DatabaseBackupSection";

export function SecurityTab() {
  return (
    <div className="space-y-6">
      <EncryptionOverviewSection />
      <DatabaseBackupSection />
      <KeyProtectionSection />
      <EraseAllDataSection />
    </div>
  );
}
