import { AncestorsStep } from "./steps/AncestorsStep";
import { MaternalLineageStep } from "./steps/MaternalLineageStep";
import { PartnerChildrenStep } from "./steps/PartnerChildrenStep";
import { ProbandStep } from "./steps/ProbandStep";
import { SiblingsStep } from "./steps/SiblingsStep";
import type { WizardStepsConfig } from "./steps/types";

/** Left panel of the pedigree wizard: shows the form for the current step. */
export function WizardSteps({
  step,
  config,
}: {
  step: number;
  config: WizardStepsConfig;
}) {
  return (
    <div className="w-full md:w-[420px] flex-shrink-0 border-b md:border-b-0 md:border-r border-border p-6 overflow-y-auto flex flex-col min-h-0 space-y-6">
      {step === 1 && <ProbandStep config={config} />}
      {step === 2 && <PartnerChildrenStep config={config} />}
      {step === 3 && <SiblingsStep config={config} />}
      {step === 4 && <AncestorsStep config={config} />}
      {step === 5 && config.generations === 3 && <MaternalLineageStep config={config} />}
    </div>
  );
}
