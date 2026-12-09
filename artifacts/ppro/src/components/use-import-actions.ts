import { useLocation } from "wouter";
import type { LocalProfile } from "@workspace/api-client-react";
import type { ImportMode, ImportedPedigree, PproFile, Step } from "@/components/import-dialog-types";
import type { ParseResult } from "@/lib/import-types";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { useProvenanceImport } from "@/components/import-actions/use-provenance-import";
import { usePlainImport } from "@/components/import-actions/use-plain-import";

export interface ImportActionsInput {
  /** The title the user typed. */
  title: string;
  /** The patient the user picked, as the select's string value. */
  patientId: string;
  filename: string;
  result: ParseResult | null;
  pproFile: PproFile | null;
  importMode: ImportMode;
  imported: ImportedPedigree | null;
  activeProfile: LocalProfile | null;
  setError: (error: string | null) => void;
  setStep: (step: Step) => void;
  setImported: (imported: ImportedPedigree | null) => void;
  setOpen: (open: boolean) => void;
  reset: () => void;
}

/** Runs the import: a checked .ppro import, or a plain file that is signed and saved as a new pedigree. */
export function useImportActions(input: ImportActionsInput) {
  const { title, patientId, filename, result, pproFile, importMode, imported, activeProfile, setError, setStep, setImported, setOpen, reset } = input;
  const [, navigate] = useLocation();
  const { openTab } = usePedigreeTabs();

  const openPedigree = (id: number, pedigreeTitle: string) => {
    openTab(id, pedigreeTitle);
    setOpen(false);
    reset();
    navigate(`/pedigrees/${id}`);
  };

  const importProvenanceFile = useProvenanceImport({
    title, patientId, activeProfile, setError, setStep, setImported, openPedigree,
  });
  const importPlainFile = usePlainImport({
    title, patientId, filename, activeProfile, setError, setStep, openPedigree,
  });

  const handleImport = () => {
    if (importMode === "ppro") {
      if (pproFile) void importProvenanceFile(pproFile);
      return;
    }
    if (result && title.trim()) void importPlainFile(result);
  };

  const openImported = () => {
    if (!imported) return;
    openPedigree(imported.id, imported.title);
  };

  return { handleImport, openImported };
}
