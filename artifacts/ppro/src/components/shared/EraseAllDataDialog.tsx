import { useId, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { secureDispose } from "@/lib/secure-disposal";

const CONFIRM_WORD = "DELETE";

interface EraseAllDataDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs only when every erase step succeeded. The caller decides what comes next. */
  onErased: () => void;
}

/**
 * Asks the user to type DELETE, then erases all local data.
 * Erase failures are shown as a toast, and the dialog stays open so the user can retry.
 */
export function EraseAllDataDialog({ open, onOpenChange, onErased }: EraseAllDataDialogProps) {
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const [erasing, setErasing] = useState(false);
  const canErase = typed === CONFIRM_WORD && !erasing;

  const handleOpenChange = (next: boolean) => {
    if (!next) setTyped("");
    onOpenChange(next);
  };

  const handleErase = async () => {
    setErasing(true);
    const report = await secureDispose();
    setErasing(false);
    if (!report.ok) {
      toast({
        title: "Could not erase everything",
        description: `Still on this device: ${report.failures.join("; ")}. Close other Pedigree PRO tabs and try again.`,
        variant: "destructive",
      });
      return;
    }
    onErased();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm gap-0 p-6 border border-slate-200 dark:border-slate-800 bg-background/95 backdrop-blur-lg shadow-2xl rounded-xl sm:rounded-xl">
        <DialogHeader className="flex flex-row items-start gap-3 mb-4 space-y-0">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 bg-destructive/10">
            <AlertTriangle className="w-4 h-4 text-destructive" />
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-sm font-semibold">Erase all local data?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              This permanently deletes every patient record, pedigree, saved template, and profile key on this device.
              It cannot be undone. The encrypted data on this device cannot be recovered without a backup.
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="space-y-2">
          <label htmlFor={inputId} className="text-xs text-muted-foreground">
            Type {CONFIRM_WORD} to confirm
          </label>
          <Input
            id={inputId}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            disabled={erasing}
            className="text-sm"
          />
        </div>

        <DialogFooter className="flex gap-2 justify-end sm:justify-end mt-6">
          <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)} disabled={erasing}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={handleErase} disabled={!canErase}>
            {erasing ? "Erasing…" : "Erase everything"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
