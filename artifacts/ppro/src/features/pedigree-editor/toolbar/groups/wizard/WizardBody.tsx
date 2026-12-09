import type { Dispatch, SetStateAction } from "react";
import type { WizardStepsConfig } from "./steps/types";
import { WizardPlacementConfirm } from "./WizardPlacementConfirm";
import { WizardPreviewPane } from "./WizardPreviewPane";
import { WizardSteps } from "./WizardSteps";
import type { PedigreeWizardConfig } from "./types";

/** Middle of the dialog: the step form and live preview, or the placement choice when the canvas is not empty. */
export function WizardBody({
  step,
  showPlacementConfirm,
  setShowPlacementConfirm,
  stepsConfig,
  currentConfig,
  onGenerate,
}: {
  step: number;
  showPlacementConfirm: boolean;
  setShowPlacementConfirm: Dispatch<SetStateAction<boolean>>;
  stepsConfig: WizardStepsConfig;
  currentConfig: PedigreeWizardConfig;
  onGenerate: (mode: "replace" | "append") => void;
}) {
  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0 bg-background">
      {showPlacementConfirm ? (
        <WizardPlacementConfirm
          onReplace={() => {
            setShowPlacementConfirm(false);
            onGenerate("replace");
          }}
          onAppend={() => {
            setShowPlacementConfirm(false);
            onGenerate("append");
          }}
        />
      ) : (
        <>
          <WizardSteps step={step} config={stepsConfig} />
          <WizardPreviewPane step={step} config={currentConfig} />
        </>
      )}
    </div>
  );
}
