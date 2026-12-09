// Browser-only dialog that asks for an optional passphrase before the backup file is downloaded.
import { Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface ExportPassphraseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  passphrase: string;
  onPassphraseChange: (value: string) => void;
  isExporting: boolean;
  onSubmit: () => void;
}

export function ExportPassphraseDialog({
  open,
  onOpenChange,
  passphrase,
  onPassphraseChange,
  isExporting,
  onSubmit,
}: ExportPassphraseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Download className="w-4 h-4 text-primary" /> Export Portable Database Backup
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Set a passphrase to encrypt your backup with PBKDF2 + AES-256-GCM. You will need this passphrase to restore your records on another machine.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <label htmlFor="export-passphrase" className="text-xs font-medium text-foreground">
            Backup Passphrase (recommended)
          </label>
          <Input
            id="export-passphrase"
            type="password"
            placeholder="Enter passphrase or leave empty for device key"
            value={passphrase}
            onChange={(e) => onPassphraseChange(e.target.value)}
            className="text-xs"
          />
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={onSubmit} disabled={isExporting}>
            {isExporting ? "Exporting..." : "Download Backup"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
