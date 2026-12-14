import { LayoutTemplate, TrendingUp, AlertTriangle, ShieldCheck, BookOpen, ClipboardList } from "lucide-react";
import { TemplateLibraryDialog } from "./templates/TemplateLibraryDialog";
import type {
  CanvasData,
  PedigreeAnnotation,
  PedigreeEdge,
  PedigreeNode,
} from "@/features/pedigree-editor/canvas/types";
import type { TemplateOption } from "@/features/pedigree-editor/utils/templates";

interface ValidationSummary {
  errorCount: number;
  warningCount: number;
}

interface ClinicalGroupProps {
  showTemplates: boolean;
  setShowTemplates: (v: boolean) => void;
  showRiskPanel: boolean;
  setShowRiskPanel: React.Dispatch<React.SetStateAction<boolean>>;
  showValidation: boolean;
  setShowValidation: React.Dispatch<React.SetStateAction<boolean>>;
  showLegend: boolean;
  setShowLegend: React.Dispatch<React.SetStateAction<boolean>>;
  validation: ValidationSummary;
  templates: readonly TemplateOption[];
  buildTemplate: (key: string) => CanvasData;
  updateCanvas: (updater: (prev: CanvasData) => CanvasData) => void;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  canvasAnnotations?: PedigreeAnnotation[];
  openConfirm?: (title: string, message: string, onConfirm: () => void, confirmLabel?: string) => void;
  labelHidden?: boolean;
  onClearSelection?: () => void;
  runAutoLayout?: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
  familyPanelOpen?: boolean;
  onToggleFamilyPanel?: () => void;
}

export function ClinicalGroup({
  showTemplates,
  setShowTemplates,
  showRiskPanel,
  setShowRiskPanel,
  showValidation,
  setShowValidation,
  showLegend,
  setShowLegend,
  validation,
  templates,
  buildTemplate,
  updateCanvas,
  canvasNodes,
  canvasEdges,
  canvasAnnotations,
  labelHidden = false,
  onClearSelection,
  familyPanelOpen = false,
  onToggleFamilyPanel,
}: ClinicalGroupProps) {
  const canvasNodesLength = canvasNodes.length;

  const handleRiskToggle = () => {
    setShowRiskPanel((v) => !v);
    setShowValidation(false);
    onClearSelection?.();
  };

  const handleValidationToggle = () => {
    setShowValidation((v) => !v);
    setShowRiskPanel(false);
    onClearSelection?.();
  };

  return (
    <div className="flex flex-col justify-between h-full border-r border-border flex-shrink-0 px-2 pt-2 pb-2">
      <div className="flex-1 flex items-center gap-1">
        <button
          type="button"
          data-testid="button-family-interview"
          onClick={() => onToggleFamilyPanel?.()}
          title="Family Interview panel"
          aria-label="Family Interview"
          aria-pressed={familyPanelOpen}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] px-1.5 py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            familyPanelOpen
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <ClipboardList className="w-5 h-5" />
          <span>Interview</span>
        </button>

        <button
          type="button"
          data-testid="button-templates"
          onClick={() => setShowTemplates(true)}
          title="Pedigree templates"
          aria-label="Pedigree templates"
          aria-expanded={showTemplates}
          aria-haspopup="dialog"
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            showTemplates ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <LayoutTemplate className="w-5 h-5" />
          <span>Templates</span>
        </button>

        <button
          type="button"
          data-testid="button-risk"
          onClick={handleRiskToggle}
          title="Risk calculator panel"
          aria-label="Risk calculator panel"
          aria-pressed={showRiskPanel}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            showRiskPanel ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span>Risk</span>
        </button>

        <button
          type="button"
          data-testid="button-validate"
          onClick={handleValidationToggle}
          title="Pedigree validation"
          aria-label="Pedigree validation"
          aria-pressed={showValidation}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            showValidation
              ? "bg-primary/10 text-primary"
              : validation.errorCount > 0
                ? "text-destructive bg-destructive/10"
                : validation.warningCount > 0
                  ? "text-foreground bg-muted"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          {validation.errorCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
          <span>
            {validation.errorCount > 0
              ? `${validation.errorCount} Err`
              : validation.warningCount > 0
                ? `${validation.warningCount} Warn`
                : "Valid"}
          </span>
        </button>

        <button
          type="button"
          data-testid="button-legend"
          onClick={() => setShowLegend((v) => !v)}
          title="Toggle legend panel"
          aria-label="Toggle legend panel"
          disabled={canvasNodesLength === 0}
          aria-pressed={showLegend}
          className={`flex flex-col items-center gap-1.5 min-w-[44px] min-h-[44px] py-1 rounded text-[11px] leading-tight font-medium transition-colors ${
            canvasNodesLength === 0
              ? "opacity-30 cursor-not-allowed"
              : showLegend
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>Legend</span>
        </button>

        <TemplateLibraryDialog
          open={showTemplates}
          onOpenChange={setShowTemplates}
          templates={templates}
          buildTemplate={buildTemplate}
          updateCanvas={updateCanvas}
          canvasNodes={canvasNodes}
          canvasEdges={canvasEdges}
          canvasAnnotations={canvasAnnotations}
        />
      </div>
      {!labelHidden && (
        <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">
          Clinical
        </div>
      )}
    </div>
  );
}
