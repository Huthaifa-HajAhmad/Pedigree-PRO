import { CheckCircle2, Download, RotateCcw, TrendingUp } from "lucide-react";
import { useMemo } from "react";
import { computeInterviewSummary } from "./interview-batch-mutations";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

export interface InterviewSummaryFinaleProps {
  canvas: CanvasData;
  skippedCount: number;
  onReviewSkipped: () => void;
  onOpenRiskPanel?: () => void;
  onOpenExportModal?: () => void;
}

/**
 * Executive end-of-interview summary card displayed when Sweep finishes
 * or when the clinician opens the Summary Finale tab.
 */
export function InterviewSummaryFinale({
  canvas,
  skippedCount,
  onReviewSkipped,
  onOpenRiskPanel,
  onOpenExportModal,
}: InterviewSummaryFinaleProps) {
  const summary = useMemo(() => computeInterviewSummary(canvas, skippedCount), [canvas, skippedCount]);
  const primaryLoop = summary.consanguinityLoops[0];

  return (
    <div data-testid="interview-summary-finale" className="space-y-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <div className="rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          <div className="text-sm font-semibold text-foreground tabular-nums">{summary.generationCount}</div>
          <div className="text-[11px] text-muted-foreground">Generations</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          <div className="text-sm font-semibold text-foreground tabular-nums">{summary.confirmedCount}</div>
          <div className="text-[11px] text-muted-foreground">Confirmed relatives</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          <div className="text-sm font-semibold text-foreground tabular-nums">{summary.affectedCount}</div>
          <div className="text-[11px] text-muted-foreground">Affected</div>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 px-2.5 py-2">
          <div className="text-sm font-semibold text-foreground font-mono tabular-nums">
            {primaryLoop ? primaryLoop.fLabel : "None"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {summary.consanguinityLoops.length > 1
              ? `${summary.consanguinityLoops.length} consanguinity loops`
              : "Consanguinity"}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-muted-foreground min-w-0">
          <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
          <span className="truncate">
            {summary.phenotypes.length > 0
              ? `Phenotypes: ${summary.phenotypes.slice(0, 4).join(" · ")}${summary.phenotypes.length > 4 ? ` +${summary.phenotypes.length - 4}` : ""}`
              : "No phenotypes recorded yet"}
            {summary.skippedCount > 0 ? ` · ${summary.skippedCount} skipped` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {skippedCount > 0 && (
            <button
              type="button"
              data-testid="button-review-skipped"
              onClick={onReviewSkipped}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full border border-border bg-card text-xs font-semibold hover:bg-accent flex items-center gap-1.5 active:scale-[0.97]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Review {skippedCount} skipped</span>
            </button>
          )}
          {onOpenRiskPanel && (
            <button
              type="button"
              data-testid="button-summary-run-risk"
              onClick={onOpenRiskPanel}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full border border-border bg-card text-xs font-semibold hover:bg-accent flex items-center gap-1.5 active:scale-[0.97]"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Run risk</span>
            </button>
          )}
          {onOpenExportModal && (
            <button
              type="button"
              data-testid="button-summary-export"
              onClick={onOpenExportModal}
              className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-action text-action-foreground surface-action text-xs font-semibold hover:bg-action-hover flex items-center gap-1.5 active:scale-[0.97]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
