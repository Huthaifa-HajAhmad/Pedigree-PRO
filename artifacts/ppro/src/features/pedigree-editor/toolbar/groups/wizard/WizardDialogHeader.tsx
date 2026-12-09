import { Sparkles } from "lucide-react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** Top bar of the wizard: icon, title and a one-line description. */
export function WizardDialogHeader() {
  return (
    <div className="px-6 py-4 border-b border-border bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
          <Sparkles className="w-4.5 h-4.5 text-primary" />
        </div>
        <div>
          <DialogTitle className="text-md font-bold text-foreground">Pedigree Auto-Builder Wizard</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">Configure family parameters to construct a structured pedigree instantly.</DialogDescription>
        </div>
      </div>
    </div>
  );
}
