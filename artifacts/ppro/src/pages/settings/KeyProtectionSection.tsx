// Security section that explains where wrapping keys live in each app mode and recommends the desktop app for clinics.
import { ShieldCheck, Info } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";

export function KeyProtectionSection() {
  return (
    <PanelSection title="Key Protection & Storage Architecture" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
      <div className="space-y-4">
        <div className="flex gap-3 p-3.5 rounded-lg border border-warning/20 bg-warning/5 text-warning-foreground">
          <Info className="w-4.5 h-4.5 text-warning flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="text-xs font-semibold block text-warning">Security Architecture Note</span>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              In browser standalone mode, database blobs, autosaved drafts, and exported backups are encrypted with AES-256-GCM within your local browser storage partition. To enable seamless single-session workflows without a login server, wrapping keys are stored in IndexedDB.
            </p>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-primary/20 bg-primary/5 flex flex-col space-y-2">
          <span className="text-xs font-semibold text-primary">Clinical Workstations & HIPAA Compliance Recommendation</span>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            For clinical environments and multi-user workstations, we recommend running the native <strong>Pedigree PRO Desktop App</strong> (Tauri), which leverages native SQLCipher database encryption paired with your operating system's hardware-backed credential keychain (Windows Credential Manager / macOS Keychain / Linux Secret Service).
          </p>
        </div>
      </div>
    </PanelSection>
  );
}
