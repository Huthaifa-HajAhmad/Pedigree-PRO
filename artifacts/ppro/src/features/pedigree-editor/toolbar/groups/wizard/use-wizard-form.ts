import { useEffect, useState } from "react";
import type { WizardStepsConfig } from "./steps/types";
import type { PedigreeWizardConfig } from "./types";
import {
  useAffectedCounts,
  useAffectedFlags,
  useLineageFields,
  useProbandFields,
} from "./use-wizard-fields";

/** Holds the wizard's current step, every answer, and the rules that keep answers consistent. */
export function useWizardForm(open: boolean) {
  const [step, setStep] = useState<number>(1);
  const [showPlacementConfirm, setShowPlacementConfirm] = useState(false);
  const lineage = useLineageFields();
  const proband = useProbandFields();
  const flags = useAffectedFlags();
  const counts = useAffectedCounts({ ...proband.values, ...lineage.values });

  // Auto-align partner sex opposite to proband sex for convenience
  const { probandSex } = proband.values;
  const { setPartnerSex } = proband.setters;
  useEffect(() => {
    if (probandSex === "male") {
      setPartnerSex("female");
    } else if (probandSex === "female") {
      setPartnerSex("male");
    }
  }, [probandSex, setPartnerSex]);

  // Reset steps and config on open
  useEffect(() => {
    if (open) {
      setStep(1);
      setShowPlacementConfirm(false);
      lineage.reset();
      proband.reset();
      flags.reset();
      counts.reset();
    }
  }, [open]);

  const currentConfig: PedigreeWizardConfig = {
    ...lineage.values, ...proband.values, ...flags.values, ...counts.values,
  };
  const stepsConfig: WizardStepsConfig = {
    ...currentConfig, ...lineage.setters, ...proband.setters, ...flags.setters, ...counts.setters,
  };
  return { step, setStep, showPlacementConfirm, setShowPlacementConfirm, currentConfig, stepsConfig };
}
