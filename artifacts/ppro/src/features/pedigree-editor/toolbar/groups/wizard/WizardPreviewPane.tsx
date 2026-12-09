import { PedigreePreview } from "./PedigreePreview";
import type { PedigreeWizardConfig } from "./types";

/** Right side of the wizard: a live preview of the pedigree as it is being configured. */
export function WizardPreviewPane({ step, config }: { step: number; config: PedigreeWizardConfig }) {
  return (
    <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/10 p-6 flex flex-col justify-center items-center relative overflow-hidden border-t md:border-t-0 border-border">
      <div className="absolute top-4 left-4 z-10">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest bg-background border border-border px-2 py-0.5 rounded-full shadow-sm">
          Live Preview
        </span>
      </div>
      <div className="w-full h-full flex items-center justify-center">
        <PedigreePreview step={step} config={config} />
      </div>
    </div>
  );
}
