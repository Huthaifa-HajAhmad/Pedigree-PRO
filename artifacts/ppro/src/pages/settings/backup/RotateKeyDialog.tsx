// Confirm dialog for rotating the database encryption key, with the effect on existing backups.
import { AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface RotateKeyDialogProps {
  isDesktop: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isRotating: boolean;
  onConfirm: () => void;
}

export function RotateKeyDialog({ isDesktop, open, onOpenChange, isRotating, onConfirm }: RotateKeyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold text-warning">
            <AlertTriangle className="w-4 h-4 text-warning" /> Rotate Encryption Key
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            This will re-encrypt your local database with a newly generated cryptographic key. Existing records will remain intact.
            {isDesktop
              ? " Backups in the app's data folder are re-encrypted too, so they still open. A backup file you copied elsewhere before this rotation will no longer open."
              : " Backups made without a passphrase before this rotation will no longer open. Passphrase backups still open."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button size="sm" onClick={onConfirm} disabled={isRotating}>
            {isRotating ? "Rotating..." : "Rotate Key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
