import { useListPatients, useListProfiles } from "@workspace/api-client-react";
import { useImportActions } from "@/components/use-import-actions";
import { useImportFileReader } from "@/components/use-import-file-reader";
import { useImportDialogState } from "@/components/use-import-dialog-state";

export type { ImportMode, ImportedPedigree, Step } from "@/components/import-dialog-types";

/** Holds the import dialog's state and runs its imports. The dialog component only renders. */
export function useImportDialog(startOpen = false) {
  const state = useImportDialogState(startOpen);
  const { data: patients } = useListPatients();
  const { data: profiles } = useListProfiles();
  const activeProfile = profiles?.[0] ?? null;

  const { handleFileInput, handleDrop } = useImportFileReader(state);

  const { handleImport, openImported } = useImportActions({
    title: state.title, patientId: state.patientId, filename: state.filename,
    result: state.result, pproFile: state.pproFile, importMode: state.importMode,
    imported: state.imported, activeProfile,
    setError: state.setError, setStep: state.setStep, setImported: state.setImported,
    setOpen: state.setOpen, reset: state.reset,
  });

  return {
    open: state.open, setOpen: state.setOpen, handleClose: state.handleClose,
    step: state.step, importMode: state.importMode, result: state.result,
    imported: state.imported, filename: state.filename, error: state.error,
    title: state.title, setTitle: state.setTitle, patientId: state.patientId,
    setPatientId: state.setPatientId, patients,
    dragOver: state.dragOver, setDragOver: state.setDragOver, fileRef: state.fileRef,
    handleFileInput, handleDrop, handleImport, openImported,
    onBack: () => { state.setStep("upload"); state.setResult(null); state.setPproFile(null); state.setError(null); },
  };
}
