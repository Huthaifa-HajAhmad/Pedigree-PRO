import { AlertTriangle, Check, Copy, Key, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ShareComposeViewProps {
  recipientKey: string;
  onRecipientKeyChange: (value: string) => void;
  ownPublicKey?: string;
  myKeyCopied: boolean;
  onCopyOwnKey: () => void;
  validationError: string | null;
  revokeSuccess: boolean;
  isGenerating: boolean;
  generateCooldown: boolean;
  mutationError: string | null;
  hasActiveShare: boolean;
  onBackToActiveShare: () => void;
  onGenerate: () => void;
}

export function ShareComposeView({
  recipientKey,
  onRecipientKeyChange,
  ownPublicKey,
  myKeyCopied,
  onCopyOwnKey,
  validationError,
  revokeSuccess,
  isGenerating,
  generateCooldown,
  mutationError,
  hasActiveShare,
  onBackToActiveShare,
  onGenerate,
}: ShareComposeViewProps) {
  const isEncrypted = Boolean(recipientKey.trim());

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="share-recipient-key"
            className="text-xs font-medium text-foreground flex items-center gap-1.5"
          >
            <Key className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Recipient public key (optional)</span>
          </label>
          {hasActiveShare && (
            <button
              type="button"
              onClick={onBackToActiveShare}
              className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 cursor-pointer"
            >
              Back to active link
            </button>
          )}
        </div>
        <input
          id="share-recipient-key"
          value={recipientKey}
          onChange={(e) => onRecipientKeyChange(e.target.value)}
          placeholder="Paste colleague's Ed25519 public key…"
          aria-invalid={Boolean(validationError)}
          aria-describedby={validationError ? "share-recipient-key-error" : "share-recipient-key-hint"}
          className={`w-full rounded-lg border bg-background px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors ${
            validationError ? "border-destructive" : "border-border"
          }`}
        />
        {validationError ? (
          <p id="share-recipient-key-error" className="text-xs text-destructive leading-relaxed" role="alert">
            {validationError}
          </p>
        ) : (
          <p id="share-recipient-key-hint" className="text-[11px] text-muted-foreground leading-relaxed">
            {hasActiveShare
              ? "Generating a new link replaces it in this panel; revoke the previous link first if you want it deleted immediately."
              : "Leave blank for an open link with the decryption key in the URL fragment, or paste a colleague's key to seal the pedigree for their profile only."}
          </p>
        )}
      </div>

      {ownPublicKey && (
        <div className="rounded-lg border border-border bg-muted/40 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Your sharing key</span>
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onCopyOwnKey} className="h-7 px-2.5 text-xs">
              {myKeyCopied ? (
                <>
                  <Check className="w-3 h-3 mr-1 text-primary" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 mr-1" aria-hidden="true" />
                  Copy
                </>
              )}
            </Button>
          </div>
          <code className="block text-[11px] font-mono text-muted-foreground break-all leading-relaxed select-all">
            {ownPublicKey}
          </code>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Share this public key with colleagues so they can encrypt pedigrees specifically for you.
          </p>
        </div>
      )}

      {revokeSuccess && (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-xs text-foreground">
          <Check className="w-4 h-4 mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <span>Previous sharing link revoked and deleted from the relay service.</span>
        </div>
      )}

      {mutationError && (
        <div
          className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{mutationError}</p>
            <p className="text-muted-foreground mt-0.5">
              Verify the recipient public key or export a .ppro backup file instead.
            </p>
          </div>
        </div>
      )}

      <Button
        type="button"
        variant="default"
        onClick={onGenerate}
        disabled={isGenerating || generateCooldown}
        className="w-full"
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>{isEncrypted ? "Encrypting…" : "Generating…"}</span>
          </>
        ) : (
          <>
            <Link2 className="w-4 h-4" aria-hidden="true" />
            <span>{isEncrypted ? "Generate encrypted link" : "Generate share link"}</span>
          </>
        )}
      </Button>
    </div>
  );
}
