// Security section that explains how the database is encrypted in each app mode, with the keychain warning.
import { Lock, AlertTriangle } from "lucide-react";
import { PanelSection } from "@/components/shared/panels/PanelSection";
import { useKeyStorageFallback } from "@workspace/api-client-react";

export function EncryptionOverviewSection() {
  return (
    <PanelSection title="Data Encryption at Rest" icon={<Lock className="w-3.5 h-3.5" />}>
      <div className="space-y-4 text-sm text-foreground">
        <KeyStorageFallbackWarning />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Pedigree PRO is designed as a serverless clinical pedigree editor. All patient data, family trees, and annotations remain strictly on your local device.
        </p>

        <div className="grid grid-cols-2 gap-4 mt-2">
          <div className="p-3 rounded-lg border border-border bg-card/40 flex flex-col space-y-1.5">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" /> Browser Mode (sql.js)
            </span>
            <span className="text-[11px] text-muted-foreground leading-relaxed">
              Database blob is encrypted with AES-256-GCM before writing to IndexedDB. Private profile keys are isolated in IndexedDB.
            </span>
          </div>
          <div className="p-3 rounded-lg border border-border bg-card/40 flex flex-col space-y-1.5">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" /> Desktop Mode (Tauri)
            </span>
            <span className="text-[11px] text-muted-foreground leading-relaxed">
              Database file is protected via SQLCipher. Master keys are securely stored in your operating system's native credential keychain.
            </span>
          </div>
        </div>
      </div>
    </PanelSection>
  );
}

/** Shown on desktop when the OS keychain refused the database key, so it lives in a file next to the database. */
function KeyStorageFallbackWarning() {
  const { data: usesFileFallback } = useKeyStorageFallback();
  if (!usesFileFallback) return null;
  return (
    <div role="alert" className="flex gap-2.5 p-3 rounded-lg border border-warning/30 bg-warning/10 text-xs leading-relaxed">
      <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" aria-hidden="true" />
      <span>
        <strong>Your operating system keychain is not available.</strong> The database key is stored in a file next to
        the database. On Windows it is encrypted for your Windows account. On other systems it is not encrypted, and
        anyone who can read your app data folder can read your records. Set up the system keychain (for example, a
        Secret Service on Linux) and restart the app to protect it.
      </span>
    </div>
  );
}
