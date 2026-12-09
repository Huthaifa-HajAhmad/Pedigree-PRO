import { Link } from "wouter";
import { ShieldAlert, KeyRound, Loader2, RefreshCw } from "lucide-react";
import type { SharedPedigreeView } from "@workspace/api-client-react";

/** Full-screen spinner shown while the shared pedigree is fetched. */
export function ShareLoading() {
  return (
    <div className="flex flex-col items-center justify-center h-dvh gap-3 bg-background">
      <Loader2 className="w-6 h-6 text-primary animate-spin" />
      <div className="text-primary tracking-widest text-sm font-mono">
        Loading...
      </div>
    </div>
  );
}

/** Picks the message for a failed load: the decrypt error, a network error, or no data. */
export function ShareFailure({
  pedigree, isError, onRetry,
}: {
  pedigree: SharedPedigreeView | undefined;
  isError: boolean;
  onRetry: () => void;
}) {
  const errorMessage = pedigree?.decryptError
    ?? (isError ? "An unexpected error occurred while loading this share link." : "No data received.");
  return <ShareUnavailable errorMessage={errorMessage} isEncrypted={pedigree?.encrypted ?? false} onRetry={onRetry} />;
}

/** Screen for a link that could not be opened: a lock for encrypted links, a 404 otherwise. */
export function ShareUnavailable({
  errorMessage, isEncrypted, onRetry,
}: {
  errorMessage: string;
  isEncrypted: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-dvh gap-4 bg-background px-6">
      {isEncrypted ? (
        <>
          <KeyRound className="w-12 h-12 text-primary/50" />
          <div className="text-3xl font-mono text-primary">🔐</div>
        </>
      ) : (
        <div className="text-5xl font-mono text-primary">404</div>
      )}
      <div className="text-muted-foreground text-sm font-mono text-center max-w-md">
        {errorMessage}
      </div>
      {isEncrypted && (
        <div className="flex items-start gap-2 px-3 py-2 rounded border border-primary/30 bg-primary/5 max-w-md">
          <ShieldAlert className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
          <p className="text-xs text-primary/80">
            End-to-end encryption ensures only the intended recipient can view the data.
            The relay and sender's browser never expose plaintext.
          </p>
        </div>
      )}
      <div className="flex items-center gap-3 mt-2">
        <button
          type="button"
          onClick={onRetry}
          className="flex items-center gap-1.5 px-4 py-2 rounded border border-border text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors font-mono"
        >
          <RefreshCw className="w-3 h-3" />
          Retry
        </button>
        <Link href="/">
          <button type="button" className="px-4 py-2 rounded border border-border text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors font-mono">
            ← Back to Pedigree PRO
          </button>
        </Link>
      </div>
    </div>
  );
}
