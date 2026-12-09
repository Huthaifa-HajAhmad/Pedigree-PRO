import { useCallback, useState } from "react";
import { useLocation } from "wouter";
import { useImportShared } from "@workspace/api-client-react";

/** Saves a shared pedigree into the user's own list and opens it. Holds the import error message until dismissed. */
export function useShareImport(token: string) {
  const [, navigate] = useLocation();
  const importMutation = useImportShared();
  const [importAttempted, setImportAttempted] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const importAndEdit = useCallback(() => {
    if (importAttempted || importMutation.isPending) return false;
    setImportAttempted(true);
    setImportError(null);
    importMutation.mutate(token, {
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
            : `Could not save this pedigree: ${message}`
        );
      },
    });
    return true;
  }, [token, navigate, importMutation, importAttempted]);

  return {
    importAndEdit,
    isPending: importMutation.isPending,
    importError,
    dismissImportError: () => setImportError(null),
  };
}
