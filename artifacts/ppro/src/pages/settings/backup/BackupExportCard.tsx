// Settings card with the "Export Backup" button and a short note on what the export creates.
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BackupExportCardProps {
  isDesktop: boolean;
  onStart: () => void;
}

export function BackupExportCard({ isDesktop, onStart }: BackupExportCardProps) {
  return (
    <div className="p-3.5 rounded-lg border border-border bg-card/40 flex flex-col justify-between space-y-3">
      <div className="space-y-1">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5 text-primary" /> Export Encrypted Backup
        </span>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {isDesktop
            ? "Generate a snapshot of the SQLCipher database file in your application directory."
            : "Export a portable AES-256-GCM encrypted backup (.json) with optional PBKDF2 passphrase protection."}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onStart}
        className="w-full text-xs"
      >
        <Download className="w-3.5 h-3.5 mr-1.5" />
        Export Backup
      </Button>
    </div>
  );
}
