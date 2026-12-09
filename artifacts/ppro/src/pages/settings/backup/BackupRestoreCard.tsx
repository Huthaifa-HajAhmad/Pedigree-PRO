// Settings card that restores a database backup: a file picker on desktop, or a JSON file input in the browser.
import { useRef, type ChangeEvent } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BackupRestoreCardProps {
  isDesktop: boolean;
  onDesktopRestore: () => void;
  onBrowserFile: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function BackupRestoreCard({ isDesktop, onDesktopRestore, onBrowserFile }: BackupRestoreCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="p-3.5 rounded-lg border border-border bg-card/40 flex flex-col justify-between space-y-3">
      <div className="space-y-1">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Upload className="w-3.5 h-3.5 text-primary" /> Restore Database
        </span>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {isDesktop
            ? "Restore from a previous SQLCipher database snapshot (.db)."
            : "Restore all clinical records from a portable JSON backup file."}
        </p>
      </div>
      {isDesktop ? (
        <Button type="button" variant="outline" size="sm" onClick={onDesktopRestore} className="w-full text-xs">
          <Upload className="w-3.5 h-3.5 mr-1.5" />
          Select Backup File
        </Button>
      ) : (
        <>
          <input ref={fileInputRef} type="file" accept=".json" aria-label="Backup file to restore" onChange={onBrowserFile} className="hidden" />
          <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="w-full text-xs">
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            Restore from JSON
          </Button>
        </>
      )}
    </div>
  );
}
