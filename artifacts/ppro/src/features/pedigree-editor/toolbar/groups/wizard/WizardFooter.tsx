import type { Dispatch, SetStateAction } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Bottom bar: step navigation on the steps screen, or Back to Config on the placement screen. */
export function WizardFooter({
  step,
  lastStep,
  showPlacementConfirm,
  hasCanvasNodes,
  setStep,
  setShowPlacementConfirm,
  onReplaceBuild,
  onClose,
}: {
  step: number;
  lastStep: number;
  showPlacementConfirm: boolean;
  hasCanvasNodes: boolean;
  setStep: Dispatch<SetStateAction<number>>;
  setShowPlacementConfirm: Dispatch<SetStateAction<boolean>>;
  onReplaceBuild: () => void;
  onClose: () => void;
}) {
  return (
    <div className="px-6 py-4 border-t border-border bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between">
      {showPlacementConfirm ? (
        <PlacementActions setShowPlacementConfirm={setShowPlacementConfirm} onClose={onClose} />
      ) : (
        <StepActions
          step={step}
          lastStep={lastStep}
          hasCanvasNodes={hasCanvasNodes}
          setStep={setStep}
          setShowPlacementConfirm={setShowPlacementConfirm}
          onReplaceBuild={onReplaceBuild}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function PlacementActions({
  setShowPlacementConfirm,
  onClose,
}: {
  setShowPlacementConfirm: Dispatch<SetStateAction<boolean>>;
  onClose: () => void;
}) {
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setShowPlacementConfirm(false)} className="gap-1.5">
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Config
      </Button>
      <Button variant="outline" size="sm" onClick={onClose}>
        Cancel
      </Button>
    </>
  );
}

function StepActions({
  step,
  lastStep,
  hasCanvasNodes,
  setStep,
  setShowPlacementConfirm,
  onReplaceBuild,
  onClose,
}: {
  step: number;
  lastStep: number;
  hasCanvasNodes: boolean;
  setStep: Dispatch<SetStateAction<number>>;
  setShowPlacementConfirm: Dispatch<SetStateAction<boolean>>;
  onReplaceBuild: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2">
        {step > 1 && (
          <Button onClick={() => setStep(step - 1)} className="gap-1.5" variant="outline" size="sm">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </Button>
        )}
        {step < lastStep ? (
          <Button onClick={() => setStep(step + 1)} className="gap-1.5" variant="outline" size="sm">
            Next
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        ) : (
          <BuildButton
            hasCanvasNodes={hasCanvasNodes}
            setShowPlacementConfirm={setShowPlacementConfirm}
            onReplaceBuild={onReplaceBuild}
          />
        )}
      </div>
      <Button variant="outline" size="sm" onClick={onClose}>
        Cancel
      </Button>
    </>
  );
}

/** Build button on the last step. Asks where to place the pedigree when the canvas already has people. */
function BuildButton({
  hasCanvasNodes,
  setShowPlacementConfirm,
  onReplaceBuild,
}: {
  hasCanvasNodes: boolean;
  setShowPlacementConfirm: Dispatch<SetStateAction<boolean>>;
  onReplaceBuild: () => void;
}) {
  return (
    <Button
      size="sm"
      onClick={() => {
        if (hasCanvasNodes) {
          setShowPlacementConfirm(true);
        } else {
          onReplaceBuild();
        }
      }}
      className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground border-primary-border"
    >
      <Sparkles className="w-3.5 h-3.5" />
      Build Pedigree
    </Button>
  );
}
