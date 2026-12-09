import { AlertTriangle, BookOpen, LayoutTemplate, ShieldCheck, TrendingUp } from "lucide-react";
import type { Ref } from "react";
import type { ValidationSummary } from "./types";

const BUTTON_BASE = "flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors";
const ACTIVE = "bg-primary/10 text-primary";
const IDLE = "text-muted-foreground hover:bg-accent hover:text-foreground";

export function TemplatesButton({ showTemplates, onOpen, ref }: { showTemplates: boolean; onOpen: () => void; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      data-testid="button-templates"
      onClick={onOpen}
      title="Pedigree templates"
      aria-label="Pedigree templates"
      aria-expanded={showTemplates}
      className={`${BUTTON_BASE} ${showTemplates ? ACTIVE : IDLE}`}
    >
      <LayoutTemplate className="w-5 h-5" />
      <span>Templates</span>
    </button>
  );
}

export function RiskButton({ showRiskPanel, onToggle }: { showRiskPanel: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      data-testid="button-risk"
      onClick={onToggle}
      title="Risk calculator panel"
      aria-label="Risk calculator panel"
      aria-pressed={showRiskPanel}
      className={`${BUTTON_BASE} ${showRiskPanel ? ACTIVE : IDLE}`}
    >
      <TrendingUp className="w-5 h-5" />
      <span>Risk</span>
    </button>
  );
}

export function ValidationButton({
  showValidation, validation, onToggle,
}: {
  showValidation: boolean;
  validation: ValidationSummary;
  onToggle: () => void;
}) {
  const tone = showValidation ? ACTIVE
    : validation.errorCount > 0 ? "text-destructive bg-destructive/10"
    : validation.warningCount > 0 ? "text-orange-400 bg-orange-400/10"
    : IDLE;
  const label = validation.errorCount > 0 ? `${validation.errorCount} Err` : validation.warningCount > 0 ? `${validation.warningCount} Warn` : "Valid";
  return (
    <button
      type="button"
      data-testid="button-validate"
      onClick={onToggle}
      title="Pedigree validation"
      aria-label="Pedigree validation"
      aria-pressed={showValidation}
      className={`${BUTTON_BASE} ${tone}`}
    >
      {validation.errorCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
      <span>{label}</span>
    </button>
  );
}

export function LegendButton({
  showLegend, canvasNodeCount, onToggle,
}: {
  showLegend: boolean;
  canvasNodeCount: number;
  onToggle: () => void;
}) {
  const tone = canvasNodeCount === 0 ? "opacity-30 cursor-not-allowed"
    : showLegend ? ACTIVE
    : IDLE;
  return (
    <button
      type="button"
      data-testid="button-legend"
      onClick={onToggle}
      title="Toggle legend panel"
      aria-label="Toggle legend panel"
      disabled={canvasNodeCount === 0}
      aria-pressed={showLegend}
      className={`${BUTTON_BASE} ${tone}`}
    >
      <BookOpen className="w-5 h-5" />
      <span>Legend</span>
    </button>
  );
}
