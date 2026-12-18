import { useGetSharedPedigree, useImportShared } from "@workspace/api-client-react";
import { getShareFragment } from "@workspace/api-client-react";
import { ShieldAlert, KeyRound, Loader2, RefreshCw, Download } from "lucide-react";
import { useState, useCallback, useEffect } from "react";
import { useParams, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ReadOnlyCanvas } from "@/features/pedigree-editor/canvas/ReadOnlyCanvas";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

function parseCanvas(raw: string | null | undefined): CanvasData {
  if (!raw) return { nodes: [], edges: [], annotations: [] };
  try {
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.nodes)
      ? { nodes: parsed.nodes ?? [], edges: parsed.edges ?? [], annotations: parsed.annotations ?? [] }
      : { nodes: [], edges: [], annotations: [] };
  } catch {
    return { nodes: [], edges: [], annotations: [] };
  }
}

export default function PedigreeShare() {
  const { token } = useParams<{ token: string }>();
  const [, navigate] = useLocation();
  const importMutation = useImportShared();
  const [importAttempted, setImportAttempted] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const { data: pedigree, isLoading, isError, refetch } = useGetSharedPedigree(token ?? "");

  // Auto-scrub key fragment from URL after successful decryption/load to protect against history/tab leaking.
  // `getShareFragment()` caches the fragment in memory first so "Save to My Pedigrees" still has the
  // decryption material after the address bar has been cleaned.
  useEffect(() => {
    if (pedigree && !pedigree.decryptError && typeof window !== "undefined" && window.location.hash) {
      getShareFragment();
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [pedigree]);

  const handleRetry = useCallback(() => {
    setRetryKey((k) => k + 1);
    refetch();
  }, [refetch]);

  const importAndEdit = useCallback(() => {
    if (importAttempted || importMutation.isPending) return false;
    setImportAttempted(true);
    setImportError(null);
    importMutation.mutate(token ?? "", {
      onSuccess: (imported) => {
        const id = (imported as { id?: number }).id;
        if (id) navigate(`/pedigrees/${id}`);
        else {
          setImportAttempted(false);
          setImportError("The shared pedigree could not be saved. Use Retry or ask the sender for a new link.");
        }
      },
      onError: (err) => {
        setImportAttempted(false);
        const message = err instanceof Error ? err.message : String(err);
        console.error("[PedigreeShare] Failed to import:", err);
        setImportError(
          message.includes("decrypt")
            ? "The decryption key for this link is missing or invalid. Open the full share link (including the part after #) and try again."
            : `Could not save this pedigree: ${message}`,
        );
      },
    });
    return true;
  }, [token, navigate, importMutation, importAttempted]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-dvh gap-3 bg-background">
        <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  if (isError || !pedigree || pedigree.decryptError) {
    const errorMessage =
      pedigree?.decryptError ??
      (isError ? "An unexpected error occurred while loading this share link." : "No data received.");

    const isEncrypted = pedigree?.encrypted ?? false;

    return (
      <div className="flex flex-col items-center justify-center h-dvh gap-4 bg-background px-6" key={retryKey}>
        {isEncrypted ? (
          <KeyRound className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
        ) : (
          <div className="text-5xl font-semibold tracking-tight text-foreground">404</div>
        )}
        <div className="text-muted-foreground text-sm text-center max-w-md">{errorMessage}</div>
        {isEncrypted && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-xl border border-border bg-muted max-w-md">
            <ShieldAlert className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              End-to-end encryption ensures only the intended recipient can view the data. The relay and sender's
              browser never expose plaintext.
            </p>
          </div>
        )}
        <div className="flex items-center gap-3 mt-2">
          <Button onClick={handleRetry}>
            <RefreshCw aria-hidden="true" />
            Retry
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Back to Pedigree PRO</Link>
          </Button>
        </div>
      </div>
    );
  }

  const canvas = parseCanvas(pedigree.canvas_data);

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-background">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b flex-shrink-0 bg-card">
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">Pedigree PRO</span>
          <span className="text-muted-foreground text-xs">•</span>
          <span className="text-sm font-semibold">{pedigree.title}</span>
          <span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium text-muted-foreground">Read-only</span>
          <Button size="sm" onClick={importAndEdit} disabled={importMutation.isPending}>
            {importMutation.isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Save to My Pedigrees
              </>
            )}
          </Button>
        </div>
        <div className="text-xs text-muted-foreground">Shared {new Date(pedigree.updated_at).toLocaleDateString()}</div>
      </div>

      {/* Import failure banner */}
      {importError && (
        <div className="flex items-start gap-2 px-5 py-2.5 border-b border-destructive/30 bg-destructive/5 text-destructive flex-shrink-0">
          <ShieldAlert className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div className="text-xs">
            <p className="font-semibold">Could not save this pedigree</p>
            <p className="opacity-80 mt-0.5">{importError}</p>
          </div>
          <button
            type="button"
            onClick={() => setImportError(null)}
            className="ml-auto text-xs font-semibold opacity-70 hover:opacity-100 transition-opacity"
            aria-label="Dismiss import error"
          >
            ✕
          </button>
        </div>
      )}

      {/* Canvas — uses real canvas components for pixel-perfect fidelity */}
      <div
        className="flex-1 overflow-hidden relative bg-background"
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--muted-foreground) / 0.15) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        {canvas.nodes.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-muted-foreground text-sm">No pedigree data in this canvas.</span>
          </div>
        ) : (
          <ReadOnlyCanvas canvas={canvas} />
        )}
      </div>

      {/* Notes footer */}
      {pedigree.notes && (
        <div className="px-5 py-3 border-t flex-shrink-0 bg-card">
          <span className="text-xs text-muted-foreground mr-2">Notes:</span>
          <span className="text-xs text-foreground/70">{pedigree.notes}</span>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center gap-6 px-5 py-2 border-t flex-shrink-0 bg-card">
        {[
          { shape: "square", label: "Male" },
          { shape: "circle", label: "Female" },
          { shape: "diamond", label: "Unknown" },
          { shape: "filled", label: "Affected" },
        ].map(({ shape, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="-7 -7 14 14">
              {shape === "square" && (
                <rect
                  x="-5"
                  y="-5"
                  width="10"
                  height="10"
                  fill="none"
                  stroke="hsl(var(--foreground) / 0.45)"
                  strokeWidth="1.2"
                  rx="1"
                />
              )}
              {shape === "circle" && (
                <circle cx="0" cy="0" r="5" fill="none" stroke="hsl(var(--foreground) / 0.45)" strokeWidth="1.2" />
              )}
              {shape === "diamond" && (
                <polygon
                  points="0,-5 5,0 0,5 -5,0"
                  fill="none"
                  stroke="hsl(var(--foreground) / 0.45)"
                  strokeWidth="1.2"
                />
              )}
              {shape === "filled" && (
                <circle
                  cx="0"
                  cy="0"
                  r="5"
                  fill="hsl(var(--primary) / 0.2)"
                  stroke="hsl(var(--primary))"
                  strokeWidth="1.2"
                />
              )}
            </svg>
            <span className="text-xs text-muted-foreground">{label}</span>
          </div>
        ))}
        <span className="ml-auto text-xs text-muted-foreground opacity-50">View-only · Shared via Pedigree PRO</span>
      </div>
    </div>
  );
}
