import { lazy, Suspense, useRef } from "react";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import type { TemplateOption } from "@/features/pedigree-editor/utils/templates";
import { useDraggable } from "@/hooks/use-draggable";
import { LegendButton, RiskButton, TemplatesButton, ValidationButton } from "./clinical/ClinicalButtons";
import type { OpenConfirm, ValidationSummary } from "./clinical/types";
import { useTemplateGallery } from "./clinical/use-template-gallery";
import { useOpenedOnce } from "./use-opened-once";

// The template library, with its thumbnails, loads the first time it is opened.
const TemplateGalleryDialog = lazy(() =>
  import("./clinical/TemplateGalleryDialog").then((m) => ({ default: m.TemplateGalleryDialog })),
);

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
  canvasNodes: any[];
  canvasEdges: any[];
  openConfirm: OpenConfirm;
  labelHidden?: boolean;
  onClearSelection?: () => void;
  runAutoLayout: (respectPinned: boolean, isManual?: boolean, selectedOnly?: boolean) => void;
}

export function ClinicalGroup({
  showTemplates, setShowTemplates, showRiskPanel, setShowRiskPanel,
  showValidation, setShowValidation, showLegend, setShowLegend,
  validation, templates, buildTemplate, updateCanvas, canvasNodes, canvasEdges, openConfirm, labelHidden = false,
  onClearSelection,
  runAutoLayout,
}: ClinicalGroupProps) {
  const gallery = useTemplateGallery({ templates, buildTemplate, updateCanvas, canvasNodes, canvasEdges, setShowTemplates });
  const { position, onPointerDown } = useDraggable();
  const canvasNodesLength = canvasNodes.length;
  const galleryMounted = useOpenedOnce(showTemplates);
  const templatesButton = useRef<HTMLButtonElement>(null);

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
        <TemplatesButton ref={templatesButton} showTemplates={showTemplates} onOpen={() => setShowTemplates(true)} />
        <RiskButton showRiskPanel={showRiskPanel} onToggle={handleRiskToggle} />
        <ValidationButton showValidation={showValidation} validation={validation} onToggle={handleValidationToggle} />
        <LegendButton showLegend={showLegend} canvasNodeCount={canvasNodesLength} onToggle={() => setShowLegend((v) => !v)} />
        {galleryMounted && (
          <Suspense fallback={null}>
            <TemplateGalleryDialog
              open={showTemplates}
              position={position}
              onPointerDown={onPointerDown}
              gallery={gallery}
              canvasNodeCount={canvasNodesLength}
              openConfirm={openConfirm}
              onClose={gallery.closeGallery}
              onOpenChange={() => gallery.closeGallery()}
              returnFocusRef={templatesButton}
            />
          </Suspense>
        )}
      </div>
      {!labelHidden && <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">Clinical</div>}
    </div>
  );
}
