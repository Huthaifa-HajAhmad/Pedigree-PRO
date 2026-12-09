import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useUpdatePedigree,
  queryKeys,
  importPedigreeNative,
  importPedigreeFromJson,
  isTauriRuntime,
  type LocalProfile,
} from "@workspace/api-client-react";
import type { ProvenanceOutcome } from "@/components/steps/SummaryStep";
import type { ImportedPedigree, PproFile, Step } from "@/components/import-dialog-types";
import { applyChosenFields } from "@/components/import-actions/apply-chosen-fields";
import { toast } from "@/hooks/use-toast";

/**
 * The backend keeps the creator signature only after it has verified it, so a
 * stored signature means the file was verified.
 */
function provenanceOutcome(storedSignature: string | null, fileHadSignature: boolean): ProvenanceOutcome {
  if (storedSignature) return "verified";
  return fileHadSignature ? "not_verified" : "unsigned";
}

export interface ProvenanceImportDeps {
  title: string;
  patientId: string;
  activeProfile: LocalProfile | null;
  setError: (error: string | null) => void;
  setStep: (step: Step) => void;
  setImported: (imported: ImportedPedigree | null) => void;
  openPedigree: (id: number, title: string) => void;
}

/** Imports a checked .ppro file as the local profile, which is recorded as the importer. Returns the import function. */
export function useProvenanceImport(deps: ProvenanceImportDeps) {
  const { title, patientId, activeProfile, setError, setStep, setImported, openPedigree } = deps;
  const queryClient = useQueryClient();
  const updatePedigree = useUpdatePedigree();

  // The desktop command takes the file's JSON text. The browser command also takes JSON text, but under a different name.
  const importPpro = useMutation({
    mutationFn: ({ content, importerKey }: { content: string; importerKey: string }) =>
      isTauriRuntime()
        ? importPedigreeFromJson(content, importerKey)
        : importPedigreeNative(content, importerKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboardStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.recentActivity });
    },
  });

  // The pedigree keeps the file's creator. A refused file (tampered, unreadable) shows an error and creates nothing.
  return async (file: PproFile) => {
    setError(null);
    setStep("importing");
    try {
      const created = await importPpro.mutateAsync({
        content: file.content,
        importerKey: activeProfile?.public_key ?? "",
      });
      if (created.duplicate) {
        // The library already holds this pedigree. Open that copy as it is: the
        // title and patient the user typed must not rename or relink it.
        toast({
          title: "Already in your library",
          description: "This pedigree is already in your library — opened the existing copy.",
        });
        openPedigree(created.id, created.title);
        return;
      }
      const savedTitle = await applyChosenFields(updatePedigree, created.id, created.title, title.trim(), patientId);
      setImported({
        id: created.id,
        title: savedTitle,
        outcome: provenanceOutcome(created.creator_signature, file.hasSignature),
      });
      setStep("done");
    } catch (err) {
      setError(`This file could not be imported: ${err instanceof Error ? err.message : String(err)}`);
      setStep("preview");
    }
  };
}
