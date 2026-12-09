import { OnboardingWelcome } from "@/components/onboarding/OnboardingWelcome";
import { OnboardingProfileForm } from "@/components/onboarding/OnboardingProfileForm";
import { OnboardingCreateStatus } from "@/components/onboarding/OnboardingCreateStatus";
import { OnboardingStepIndicator } from "@/components/onboarding/OnboardingStepIndicator";
import { useOnboardingFlow } from "@/components/onboarding/use-onboarding-flow";

export default function Onboarding() {
  const flow = useOnboardingFlow();

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-background relative overflow-hidden">
      {/* Background ambient glows */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full filter blur-[80px] -z-10 animate-pulse duration-[8000ms]" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-teal-500/5 rounded-full filter blur-[80px] -z-10 animate-pulse duration-[6000ms]" />

      <div className="w-full max-w-xl border border-border bg-card rounded-2xl shadow-2xl p-8 flex flex-col items-center justify-between relative overflow-hidden transition-all duration-300">
        <OnboardingStepIndicator step={flow.step} />

        {flow.step === 1 && <OnboardingWelcome onNext={() => flow.setStep(2)} />}

        {flow.step === 2 && (
          <OnboardingProfileForm
            name={flow.name}
            onNameChange={flow.setName}
            selectedRole={flow.selectedRole}
            onRoleChange={flow.setSelectedRole}
            customRole={flow.customRole}
            onCustomRoleChange={flow.setCustomRole}
            onBack={() => flow.setStep(1)}
            onCreate={flow.handleCreateProfile}
          />
        )}

        {flow.step === 3 && (
          <OnboardingCreateStatus
            isPending={flow.createProfile.isPending}
            isSuccess={flow.createProfile.isSuccess}
            publicKey={flow.publicKey}
            onRetry={() => flow.setStep(2)}
          />
        )}
      </div>
    </div>
  );
}
