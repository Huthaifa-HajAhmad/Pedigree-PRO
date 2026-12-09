import { User, ArrowLeft, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OnboardingNameField, OnboardingRoleField, OTHER_SPECIALIST } from "@/components/onboarding/OnboardingProfileFields";

interface OnboardingProfileFormProps {
  name: string;
  onNameChange: (name: string) => void;
  selectedRole: string;
  onRoleChange: (role: string) => void;
  customRole: string;
  onCustomRoleChange: (role: string) => void;
  onBack: () => void;
  onCreate: () => void;
}

/** Step 2: the display name and role fields, with Back and Create buttons. */
export function OnboardingProfileForm({
  name, onNameChange, selectedRole, onRoleChange, customRole, onCustomRoleChange, onBack, onCreate,
}: OnboardingProfileFormProps) {
  const isOther = selectedRole === OTHER_SPECIALIST;
  return (
    <div className="w-full flex-1 flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
        <User className="w-6 h-6 text-primary" />
      </div>
      <h2 className="text-xl font-bold tracking-tight text-foreground text-center">
        Create Your Profile
      </h2>
      <p className="text-muted-foreground text-xs text-center mt-1 max-w-sm">
        Your profile attributes your pedigree saves, organizes patient folders, and secures your local data file.
      </p>

      <div className="w-full space-y-4 my-8 max-w-md text-left">
        <OnboardingNameField name={name} onChange={onNameChange} />
        <OnboardingRoleField
          selectedRole={selectedRole}
          onRoleChange={onRoleChange}
          customRole={customRole}
          onCustomRoleChange={onCustomRoleChange}
        />
      </div>

      <div className="w-full max-w-md flex gap-3">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        <Button
          onClick={onCreate}
          disabled={!name.trim() || (isOther && !customRole.trim())}
          className="flex-1 gap-2"
        >
          Create My Profile
          <KeyRound className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
