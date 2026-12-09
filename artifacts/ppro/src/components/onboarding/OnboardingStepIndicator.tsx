/** The three small dots at the top of the onboarding card. The current step is a longer, filled dot. */
export function OnboardingStepIndicator({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-1.5 mb-8">
      {[1, 2, 3].map((n) => (
        <div key={n} className={`h-1.5 rounded-full transition-all duration-300 ${step === n ? "w-8 bg-primary" : "w-2 bg-muted-foreground/30"}`} />
      ))}
    </div>
  );
}
