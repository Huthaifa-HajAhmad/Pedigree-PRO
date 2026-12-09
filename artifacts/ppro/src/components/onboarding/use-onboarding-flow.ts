import { useState, useEffect } from "react";
import { useCreateProfile } from "@workspace/api-client-react";

/** The three onboarding steps, their form values, and the profile creation request. */
export function useOnboardingFlow() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [selectedRole, setSelectedRole] = useState("Clinical Geneticist");
  const [customRole, setCustomRole] = useState("");
  const [creationStarted, setCreationStarted] = useState(false);
  const [publicKey, setPublicKey] = useState<string | null>(null);

  const createProfile = useCreateProfile();

  const handleCreateProfile = () => {
    if (!name.trim()) return;
    setStep(3);
    setCreationStarted(true);
  };

  useEffect(() => {
    if (creationStarted && !createProfile.isPending && !createProfile.isSuccess && !createProfile.isError) {
      createProfile.mutate(
        {
          display_name: name.trim(),
          role_label: selectedRole === "Other Specialist" ? customRole.trim() : selectedRole
        },
        {
          onSuccess: (data) => {
            setPublicKey(data.public_key);
          },
          onError: () => {
            setCreationStarted(false);
            setStep(2);
          },
        }
      );
    }
  }, [creationStarted, name, selectedRole, customRole, createProfile]);

  return {
    step, setStep,
    name, setName,
    selectedRole, setSelectedRole,
    customRole, setCustomRole,
    publicKey,
    createProfile,
    handleCreateProfile,
  };
}
