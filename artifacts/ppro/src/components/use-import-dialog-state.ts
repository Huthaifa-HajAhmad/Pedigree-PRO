import { useRef, useState } from "react";
import type { ImportMode, ImportedPedigree, PproFile, Step } from "@/components/import-dialog-types";
import type { ParseResult } from "@/lib/import-types";

/** The import dialog's plain state: step, file, title, patient, errors, and a reset that clears it all. */
export function useImportDialogState(startOpen: boolean) {
  const [open, setOpen] = useState(startOpen);
  const [step, setStep] = useState<Step>("upload");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [pproFile, setPproFile] = useState<PproFile | null>(null);
  const [imported, setImported] = useState<ImportedPedigree | null>(null);
  const [filename, setFilename] = useState("");
  const [title, setTitle] = useState("");
  const [patientId, setPatientId] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("ped");
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStep("upload");
    setResult(null);
    setPproFile(null);
    setImported(null);
    setFilename("");
    setTitle("");
    setPatientId("");
    setError(null);
    setDragOver(false);
    setImportMode("ped");
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    setOpen(v);
  };

  return {
    open, setOpen, handleClose,
    step, setStep, result, setResult, pproFile, setPproFile, imported, setImported,
    filename, setFilename, title, setTitle, patientId, setPatientId,
    dragOver, setDragOver, error, setError, importMode, setImportMode, fileRef, reset,
  };
}
