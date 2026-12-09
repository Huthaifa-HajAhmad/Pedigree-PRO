import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { EraseAllDataDialog } from "@/components/shared/EraseAllDataDialog";

/** The "Erase All Local Data" panel on the settings page. Reloads the app once the erase succeeds. */
export function EraseAllDataSection() {
  const [open, setOpen] = useState(false);

  return (
    <PanelSection title="Data Erasure & Right-to-Erasure (GDPR / HIPAA)" icon={<Trash2 className="w-3.5 h-3.5 text-destructive" />}>
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Permanently destroy all clinical records, patients, pedigrees, saved templates, and cryptographic profile keys stored on this device.
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-3.5 py-2 text-xs font-medium text-destructive-foreground bg-destructive hover:bg-destructive/90 rounded-md transition-colors flex items-center gap-2"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Erase All Local Data
        </button>
        <EraseAllDataDialog
          open={open}
          onOpenChange={setOpen}
          onErased={() => window.location.reload()}
        />
      </div>
    </PanelSection>
  );
}
