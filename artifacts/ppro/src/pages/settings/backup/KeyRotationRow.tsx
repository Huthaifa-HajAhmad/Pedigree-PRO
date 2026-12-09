// Row in the backup card that starts a key rotation, with a note on what rotation does on this platform.
import { KeyRound, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface KeyRotationRowProps {
  isDesktop: boolean;
  onRotate: () => void;
}

export function KeyRotationRow({ isDesktop, onRotate }: KeyRotationRowProps) {
  return (
    <div className="p-3 rounded-lg border border-border bg-card/40 flex items-center justify-between gap-3">
      <div className="space-y-0.5">
        <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5 text-muted-foreground" /> Rotate Encryption Key
        </span>
        <p className="text-[11px] text-muted-foreground">
          {isDesktop
            ? "Re-encrypt local SQLCipher database at rest with a fresh master key stored in OS Keychain."
            : "Re-encrypt the local database with a new random key, which replaces the stored one."}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onRotate}
        className="text-xs flex-shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
        Rotate Key
      </Button>
    </div>
  );
}
