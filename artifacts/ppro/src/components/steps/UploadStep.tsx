import { Upload, ChevronDown, ChevronUp, FileCheck, FileText, Paintbrush, AlertTriangle } from "lucide-react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

interface UploadStepProps {
  dragOver: boolean;
  setDragOver: Dispatch<SetStateAction<boolean>>;
  fileRef: RefObject<HTMLInputElement | null>;
  handleFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleDrop: (e: React.DragEvent) => void;
  onCancel: () => void;
  error: string | null;
}

export function UploadStep({
  dragOver,
  setDragOver,
  fileRef,
  handleFileInput,
  handleDrop,
  onCancel,
  error,
}: UploadStepProps) {
  const [formatsExpanded, setFormatsExpanded] = useState(false);

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Drop pedigree file here or press Enter to browse"
        data-testid="dropzone"
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileRef.current?.click();
          }
        }}
        className={`border border-dashed rounded-lg p-7 flex flex-col items-center justify-center gap-2.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          dragOver
            ? "border-primary bg-primary/10"
            : "border-border bg-muted/30 hover:border-primary/50 hover:bg-muted/50"
        }`}
      >
        <Upload
          className={`w-6 h-6 transition-colors ${dragOver ? "text-primary" : "text-muted-foreground"}`}
          aria-hidden="true"
        />
        <div className="text-center space-y-1">
          <div className="text-sm font-medium text-foreground">Drop file here or click to browse</div>
          <div className="text-xs text-muted-foreground">
            .ppro up to 20 MB · .ped, .csv, .tsv, .hap, .tfam, .hp, .txt up to 5 MB
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept=".ped,.hap,.tfam,.hp,.csv,.tsv,.txt,.utf8,.ppro"
          onChange={handleFileInput}
          data-testid="file-input"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 text-destructive bg-destructive/10 border border-destructive/30 rounded-lg p-3 text-xs"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="button"
        aria-expanded={formatsExpanded}
        onClick={() => setFormatsExpanded((v) => !v)}
        className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring py-0.5 cursor-pointer"
      >
        {formatsExpanded ? (
          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        <span className="font-medium">Supported formats</span>
        <span className="text-muted-foreground/70">3 formats</span>
      </button>

      {formatsExpanded && (
        <div className="space-y-2 text-xs">
          <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/40">
            <FileCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold text-foreground">
                Pedigree PRO <span className="text-muted-foreground font-normal">.ppro (max 20 MB)</span>
              </div>
              <div className="text-muted-foreground mt-0.5 leading-relaxed">
                Native Pedigree PRO export with schema validation. Preserves node coordinates, styling, and annotations.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/40">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold text-foreground">
                PLINK PED{" "}
                <span className="text-muted-foreground font-normal">.ped .hap .tfam .csv .tsv .txt (max 5 MB)</span>
              </div>
              <div className="text-muted-foreground mt-0.5 leading-relaxed">
                Standard pedigree format. Columns: FamilyID, IndividualID, FatherID, MotherID, Sex, Phenotype.
                Auto-layout applied on import.
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 p-2.5 rounded-lg border border-border bg-muted/40">
            <Paintbrush className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold text-foreground">
                HaploPainter <span className="text-muted-foreground font-normal">.hp .txt .utf8 (max 5 MB)</span>
              </div>
              <div className="text-muted-foreground mt-0.5 leading-relaxed">
                HaploPainter pedigree export. Auto-detects explicit, header-delimited, or whitespace-delimited format
                variants.
              </div>
            </div>
          </div>
        </div>
      )}

      <DialogFooter className="pt-1">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </DialogFooter>
    </div>
  );
}
