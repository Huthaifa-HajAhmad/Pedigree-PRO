import { useQueryClient } from "@tanstack/react-query";
import {
  useCreatePedigree,
  queryKeys,
  signCanvasHash,
  type LocalProfile,
} from "@workspace/api-client-react";
import { computeHash } from "@workspace/crypto";
import type { Step } from "@/components/import-dialog-types";
import type { ParseResult } from "@/lib/import-types";

/** Signs the canvas with the local profile. Without a profile the pedigree is saved unsigned. */
async function signPlainPedigree(profile: LocalProfile | null, canvasHash: string) {
  const signed = profile ? await signCanvasHash(profile.id, canvasHash) : null;
  return {
    creatorKey: signed?.publicKey ?? profile?.public_key ?? "",
    creatorSignature: signed?.signature ?? null,
  };
}

function importNotes(filename: string, warnings: string[]): string | undefined {
  return `Imported from ${filename}. ${warnings.length > 0 ? "Warnings: " + warnings.join("; ") : ""}`.trim() || undefined;
}

export interface PlainImportDeps {
  title: string;
  patientId: string;
  filename: string;
  activeProfile: LocalProfile | null;
  setError: (error: string | null) => void;
  setStep: (step: Step) => void;
  openPedigree: (id: number, title: string) => void;
}

/** Saves a plain file as a new pedigree. The local profile becomes its creator and signs it. Returns the import function. */
export function usePlainImport(deps: PlainImportDeps) {
  const { title, patientId, filename, activeProfile, setError, setStep, openPedigree } = deps;
  const queryClient = useQueryClient();
  const createPedigree = useCreatePedigree();

  return async (parsed: ParseResult) => {
    setError(null);
    setStep("importing");
    const canvasData = JSON.stringify(parsed.canvasData);
    const canvasHash = computeHash(canvasData);
    let signer: Awaited<ReturnType<typeof signPlainPedigree>>;
    try {
      signer = await signPlainPedigree(activeProfile, canvasHash);
    } catch (err) {
      setError(`Could not sign this pedigree: ${err instanceof Error ? err.message : String(err)}`);
      setStep("preview");
      return;
    }
    createPedigree.mutate({
      title: title.trim(),
      patient_id: patientId ? parseInt(patientId, 10) : undefined,
      notes: importNotes(filename, parsed.warnings),
      canvas_data: canvasData,
      canvas_hash: canvasHash,
      creator_key: signer.creatorKey,
      creator_signature: signer.creatorSignature,
    }, {
      onSuccess: (pedigree) => {
        queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
        openPedigree(pedigree.id, pedigree.title);
      },
      onError: () => { setError("Failed to create pedigree."); setStep("preview"); },
    });
  };
}
