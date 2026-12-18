import { FileText, X, AlertTriangle, Skull, Star, GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ParseResult } from "@/lib/import-pedigree";

interface PreviewStepProps {
  importMode: "ped" | "ppro";
  filename: string;
  title: string;
  setTitle: (v: string) => void;
  patientId: string;
  setPatientId: (v: string) => void;
  result: ParseResult;
  error: string | null;
  onBack: () => void;
  onImport: () => void;
  patients?: Array<{ id: number; first_name: string; last_name: string }> | null;
}

export function PreviewStep({
  importMode,
  filename,
  title,
  setTitle,
  patientId,
  setPatientId,
  result,
  error,
  onBack,
  onImport,
  patients,
}: PreviewStepProps) {
  const isPPro = importMode === "ppro";
  const subtitle = isPPro
    ? "Pedigree PRO native export — cryptographic provenance verified"
    : `${result.canvasData.nodes.length} individuals · ${result.canvasData.edges.length} relationships`;

  const hasDeceased = result.canvasData.nodes.some((n) => n.deceased);
  const hasProband = result.canvasData.nodes.some((n) => n.proband);
  const hasTwins = result.canvasData.edges.some((e) => e.twinGroup);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 p-3 border border-border rounded-lg bg-muted/40">
        <FileText className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-foreground truncate">{filename}</div>
          <div className="text-xs text-muted-foreground">{subtitle}</div>
          {!isPPro && (hasDeceased || hasProband || hasTwins) && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {hasDeceased && (
                <span className="inline-flex items-center gap-1 text-[10px] border border-border bg-background rounded-full px-2 py-0.5 text-muted-foreground">
                  <Skull className="w-3 h-3" aria-hidden="true" /> Deceased
                </span>
              )}
              {hasProband && (
                <span className="inline-flex items-center gap-1 text-[10px] border border-border bg-background rounded-full px-2 py-0.5 text-muted-foreground">
                  <Star className="w-3 h-3" aria-hidden="true" /> Proband
                </span>
              )}
              {hasTwins && (
                <span className="inline-flex items-center gap-1 text-[10px] border border-border bg-background rounded-full px-2 py-0.5 text-muted-foreground">
                  <GitBranch className="w-3 h-3" aria-hidden="true" /> Twins
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label="Remove file"
          onClick={onBack}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {result.droppedSummary && (
        <div
          data-testid="import-dropped-summary"
          className="border border-destructive/30 bg-destructive/10 rounded-lg p-3 space-y-1"
        >
          <div className="flex items-center gap-2 text-destructive text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Invalid structure excluded
          </div>
          <div className="text-xs text-destructive/90 leading-relaxed">
            Excluded{" "}
            {result.droppedSummary.droppedNodeLabels.length > 0
              ? `${result.droppedSummary.droppedNodeLabels.length} individual(s) (${result.droppedSummary.droppedNodeLabels.slice(0, 6).join(", ")}${result.droppedSummary.droppedNodeLabels.length > 6 ? ", ..." : ""})`
              : "0 individuals"}{" "}
            and {result.droppedSummary.droppedEdgeCount} relationship edge(s) that violated pedigree integrity rules.
            Review the warnings below before importing.
          </div>
        </div>
      )}

      {result.warnings.length > 0 && (
        <div className="border border-border bg-muted/50 rounded-lg p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {result.warnings.length} warning
            {result.warnings.length !== 1 ? "s" : ""}
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
            {result.warnings.map((w, i) => (
              <div key={`${w.substring(0, 24)}-${i}`} className="text-xs text-muted-foreground">
                {w}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor={`import-title-${importMode}`} className="text-xs font-medium text-foreground block">
          Pedigree title
        </label>
        <Input
          id={`import-title-${importMode}`}
          data-testid="input-import-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="bg-background border-border text-sm"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`import-patient-${importMode}`} className="text-xs font-medium text-foreground block">
          Link to patient (optional)
        </label>
        <select
          id={`import-patient-${importMode}`}
          data-testid="select-import-patient"
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">No patient</option>
          {patients?.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.last_name}, {p.first_name}
            </option>
          ))}
        </select>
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

      <DialogFooter className="pt-1">
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          Back
        </Button>
        <Button type="button" size="sm" data-testid="button-confirm-import" onClick={onImport} disabled={!title.trim()}>
          Import & Open Editor
        </Button>
      </DialogFooter>
    </div>
  );
}
