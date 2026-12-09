import type React from "react";
import { validatePproExport } from "@workspace/browser-backend";
import type { ImportMode, PproFile, Step } from "@/components/import-dialog-types";
import { getModuleCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { parseFile } from "@/lib/import-pedigree";
import type { ParseResult } from "@/lib/import-types";

// Matches the desktop backend's limit for JSON import, so both builds accept the same files.
const MAX_PPRO_BYTES = 15 * 1024 * 1024;
const MAX_PLAIN_BYTES = 5 * 1024 * 1024;
const PLAIN_EXTENSIONS = ["ped", "hap", "tfam", "hp", "csv", "tsv", "txt", "utf8"];

function fileExtension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

/** Reads a file as UTF-8 text. `onText` gets the text; a read failure goes to `onError`. */
function readFileText(file: File, onText: (content: string) => void, onError: (message: string) => void) {
  const reader = new FileReader();
  reader.onload = (e) => onText(e.target?.result as string);
  reader.onerror = () => onError("Failed to read file.");
  reader.readAsText(file, "UTF-8");
}

/** The dialog state that picking a file changes. */
export interface ImportFileStateSetters {
  setError: (error: string | null) => void;
  setResult: (result: ParseResult | null) => void;
  setPproFile: (file: PproFile | null) => void;
  setFilename: (name: string) => void;
  setTitle: (title: string) => void;
  setStep: (step: Step) => void;
  setImportMode: (mode: ImportMode) => void;
  setDragOver: (over: boolean) => void;
}

/** Only checks the file's shape. The signature check happens when the file is imported. */
function readPproFile(file: File, s: ImportFileStateSetters) {
  if (file.size > MAX_PPRO_BYTES) { s.setError("File too large (max 15 MB)."); return; }
  readFileText(file, (content) => {
    try {
      const validated = validatePproExport(JSON.parse(content));
      const suggested = validated.pedigree?.title || file.name.replace(".ppro", "");
      s.setPproFile({ content, hasSignature: !!validated.provenance.creator_signature });
      s.setResult({
        canvasData: (validated.pedigree?.canvas_data as any) || { nodes: [], edges: [], annotations: [] },
        familyIds: [], warnings: [], suggestedTitle: suggested,
      });
      s.setFilename(file.name);
      s.setTitle(suggested);
      s.setStep("preview");
    } catch (err) { s.setError(`Invalid .ppro file: ${err instanceof Error ? err.message : String(err)}`); }
  }, s.setError);
}

/** Parses a plain pedigree file (.ped, .csv and similar) into the preview step. */
function readPlainFile(file: File, s: ImportFileStateSetters) {
  if (!PLAIN_EXTENSIONS.includes(fileExtension(file.name))) {
    s.setError(`Unsupported file type ".${fileExtension(file.name)}". Accepted: .ped, .hap, .tfam, .hp, .csv, .tsv, .txt, .utf8, .ppro`);
    return;
  }
  if (file.size > MAX_PLAIN_BYTES) { s.setError("File too large (max 5 MB)."); return; }
  readFileText(file, (content) => {
    try {
      const canvasConfig = getModuleCanvasConfig();
      const parsed = parseFile(content, file.name, { coupleSpacing: canvasConfig.coupleSpacing, documentBounds: canvasConfig.documentBounds });
      s.setResult(parsed); s.setFilename(file.name); s.setTitle(parsed.suggestedTitle); s.setStep("preview");
    } catch (err) { s.setError(`Parse error: ${err instanceof Error ? err.message : String(err)}`); }
  }, s.setError);
}

/** Turns a picked or dropped file into the preview step. Plain files are parsed here; .ppro files are checked on import. */
export function useImportFileReader(s: ImportFileStateSetters) {
  const processFile = (file: File) => {
    s.setError(null);
    const mode: ImportMode = fileExtension(file.name) === "ppro" ? "ppro" : "ped";
    s.setImportMode(mode);
    if (mode === "ppro") readPproFile(file, s);
    else readPlainFile(file, s);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    s.setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  return { handleFileInput, handleDrop };
}
