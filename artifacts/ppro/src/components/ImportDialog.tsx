import { Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { UploadStep } from "@/components/steps/UploadStep";
import { PreviewStep } from "@/components/steps/PreviewStep";
import { ImportingStep } from "@/components/steps/ImportingStep";
import { SummaryStep } from "@/components/steps/SummaryStep";
import { useImportDialog } from "@/components/use-import-dialog";

interface Props {
  children: React.ReactNode;
  /** Opens the dialog on first render, for links that name the import action. */
  startOpen?: boolean;
}

export function ImportDialog({ children, startOpen = false }: Props) {
  const dialog = useImportDialog(startOpen);

  return (
    <Dialog open={dialog.open} onOpenChange={dialog.handleClose}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="border border-slate-200 dark:border-slate-800 max-w-lg bg-background/95 backdrop-blur-lg shadow-2xl rounded-xl sm:rounded-xl">
        <DialogHeader>
          <DialogTitle className="text-sm uppercase tracking-wider flex items-center gap-2 text-primary">
            <Upload className="w-4 h-4" /> Import Pedigree
          </DialogTitle>
        </DialogHeader>

        {dialog.step === "upload" && (
          <UploadStep dragOver={dialog.dragOver} setDragOver={dialog.setDragOver} fileRef={dialog.fileRef}
            handleFileInput={dialog.handleFileInput} handleDrop={dialog.handleDrop} error={dialog.error} />
        )}

        {dialog.step === "preview" && dialog.result && (
          <PreviewStep importMode={dialog.importMode} filename={dialog.filename} title={dialog.title} setTitle={dialog.setTitle}
            patientId={dialog.patientId} setPatientId={dialog.setPatientId} result={dialog.result}
            error={dialog.error} patients={dialog.patients}
            onBack={dialog.onBack} onImport={dialog.handleImport} />
        )}

        {dialog.step === "importing" && <ImportingStep importMode={dialog.importMode} />}

        {dialog.step === "done" && dialog.imported && (
          <SummaryStep title={dialog.imported.title} outcome={dialog.imported.outcome} onOpen={dialog.openImported} />
        )}
      </DialogContent>
    </Dialog>
  );
}
