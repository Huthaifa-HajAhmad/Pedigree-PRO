import { FileText, X, AlertTriangle, Skull, Star, GitBranch } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      <div className="flex items-center gap-3 p-3 border border-border rounded bg-muted/30">
        <FileText className="w-5 h-5 text-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{filename}</div>
          <div className="text-xs text-muted-foreground">{subtitle}</div>
          {!isPPro && (hasDeceased || hasProband || hasTwins) && (
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              {hasDeceased && (
                <span className="inline-flex items-center gap-1 text-[10px] bg-muted rounded-full px-2 py-0.5 text-muted-foreground">
                  <Skull className="w-3 h-3" /> Deceased
                </span>
              )}
              {hasProband && (
                <span className="inline-flex items-center gap-1 text-[10px] bg-muted rounded-full px-2 py-0.5 text-muted-foreground">
                  <Star className="w-3 h-3" /> Proband
                </span>
              )}
              {hasTwins && (
                <span className="inline-flex items-center gap-1 text-[10px] bg-muted rounded-full px-2 py-0.5 text-muted-foreground">
                  <GitBranch className="w-3 h-3" /> Twins
                </span>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          aria-label="Remove file"
          onClick={onBack}
          className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {result.droppedSummary && (
        <div
          data-testid="import-dropped-summary"
          className="border border-destructive/30 bg-destructive/10 rounded p-3 space-y-1"
        >
          <div className="flex items-center gap-2 text-destructive text-xs font-semibold uppercase tracking-wider">
            <AlertTriangle className="w-3.5 h-3.5" /> Invalid structure excluded
          </div>
          <div className="text-xs text-destructive/90">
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
        <div className="border border-amber-500/20 bg-amber-500/5 dark:bg-amber-500/10 dark:border-amber-500/30 rounded p-3 space-y-1">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 text-xs font-semibold uppercase tracking-wider sticky top-0 pb-1">
            <AlertTriangle className="w-3.5 h-3.5" /> {result.warnings.length} warning
            {result.warnings.length !== 1 ? "s" : ""}
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
            {result.warnings.map((w, i) => (
              <div key={`${w.substring(0, 24)}-${i}`} className="text-xs text-amber-700 dark:text-amber-300/90">
                {w}
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor={`import-title-${importMode}`}
          className="text-xs text-muted-foreground uppercase tracking-wider block mb-1"
        >
          Pedigree Title
        </label>
        <input
          id={`import-title-${importMode}`}
          data-testid="input-import-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="w-full bg-muted border border-border rounded px-3 py-2 text-sm outline-none focus:border-primary transition-colors"
        />
      </div>
      <div>
        <label
          htmlFor={`import-patient-${importMode}`}
          className="text-xs text-muted-foreground uppercase tracking-wider block mb-1"
        >
          Link to Patient (optional)
        </label>
        <select
          id={`import-patient-${importMode}`}
          data-testid="select-import-patient"
          value={patientId}
          onChange={(e) => setPatientId(e.target.value)}
          className="w-full bg-muted border border-border rounded px-3 py-2 text-sm outline-none focus:border-primary transition-colors text-foreground"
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
        <div className="flex items-start gap-2 text-destructive bg-destructive/10 border border-destructive/30 rounded p-3 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex gap-3">
        <Button variant="outline" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button data-testid="button-confirm-import" onClick={onImport} disabled={!title.trim()} className="flex-1">
          Import & Open Editor
        </Button>
      </div>
    </div>
  );
}
