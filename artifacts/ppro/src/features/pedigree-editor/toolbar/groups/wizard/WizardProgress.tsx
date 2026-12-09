/** Row of step bars with a "Step n of N" label. The current step is highlighted. */
export function WizardProgress({ step, lastStep }: { step: number; lastStep: number }) {
  return (
    <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-slate-50/20 dark:bg-slate-950/20">
      <div className="flex items-center gap-1.5 flex-1 max-w-xs">
        {Array.from({ length: lastStep }, (_, i) => i + 1).map((s) => (
          <div
            key={s}
            className={`h-1.5 rounded-full flex-1 transition-all duration-300 ${
              s === step
                ? "bg-primary"
                : s < step
                ? "bg-primary/40"
                : "bg-muted-foreground/20"
            }`}
          />
        ))}
      </div>
      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
        Step {step} of {lastStep}
      </span>
    </div>
  );
}
