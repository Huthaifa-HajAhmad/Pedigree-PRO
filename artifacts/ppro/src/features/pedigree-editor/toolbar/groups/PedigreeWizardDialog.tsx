import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useCanvasConfig } from "@/features/pedigree-editor/context/CanvasConfigContext";

import type { PedigreeWizardDialogProps } from "./wizard/types";
import { generateIntoCanvas } from "./wizard/generate-into-canvas";
import { WizardBody } from "./wizard/WizardBody";
import { WizardDialogHeader } from "./wizard/WizardDialogHeader";
import { WizardFooter } from "./wizard/WizardFooter";
import { WizardProgress } from "./wizard/WizardProgress";
import { useWizardForm } from "./wizard/use-wizard-form";

export function PedigreeWizardDialog({
  open,
  onClose,
  updateCanvas,
  canvasNodes,
  openConfirm,
}: PedigreeWizardDialogProps) {
  const { config } = useCanvasConfig();
  const { step, setStep, showPlacementConfirm, setShowPlacementConfirm, currentConfig, stepsConfig } = useWizardForm(open);
  const lastStep = currentConfig.generations === 2 ? 4 : 5;
  const hasCanvasNodes = canvasNodes.length > 0;

  const handleGenerate = (mode: "replace" | "append") => {
    generateIntoCanvas({
      config: currentConfig, mode, canvasHasNodes: hasCanvasNodes, canvasConfig: config,
      updateCanvas, openConfirm, onClose,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl md:max-w-6xl p-0 overflow-hidden bg-background border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-[85vh] md:h-[620px] max-h-[95vh] animate-in fade-in zoom-in-95 duration-200">
        <WizardDialogHeader />

        {!showPlacementConfirm && <WizardProgress step={step} lastStep={lastStep} />}

        <WizardBody
          step={step}
          showPlacementConfirm={showPlacementConfirm}
          setShowPlacementConfirm={setShowPlacementConfirm}
          stepsConfig={stepsConfig}
          currentConfig={currentConfig}
          onGenerate={handleGenerate}
        />

        <WizardFooter
          step={step}
          lastStep={lastStep}
          showPlacementConfirm={showPlacementConfirm}
          hasCanvasNodes={hasCanvasNodes}
          setStep={setStep}
          setShowPlacementConfirm={setShowPlacementConfirm}
          onReplaceBuild={() => handleGenerate("replace")}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}
