import { useEffect, useState } from "react";
import { useUpdateProfile, type LocalProfile } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

export interface ProfileEditor {
  editing: boolean;
  startEditing: () => void;
  cancel: () => void;
  save: () => void;
  saving: boolean;
  draftName: string;
  setDraftName: (name: string) => void;
  draftRole: string;
  setDraftRole: (role: string) => void;
}

/** Inline editing of the display name and role. Empty fields keep the saved value. */
export function useProfileEditor(profile: LocalProfile): ProfileEditor {
  const updateProfile = useUpdateProfile();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.display_name);
  const [draftRole, setDraftRole] = useState(profile.role_label);

  useEffect(() => {
    setDraftName(profile.display_name);
    setDraftRole(profile.role_label);
  }, [profile.display_name, profile.role_label]);

  const save = () => {
    updateProfile.mutate({
      id: profile.id,
      display_name: draftName.trim() || profile.display_name,
      role_label: draftRole.trim() || profile.role_label,
    }, {
      onSuccess: () => setEditing(false),
      onError: () => toast({ title: "Could not save profile", description: "Your changes were not saved. Try again.", variant: "destructive" }),
    });
  };

  const cancel = () => {
    setEditing(false);
    setDraftName(profile.display_name);
    setDraftRole(profile.role_label);
  };

  return {
    editing,
    startEditing: () => setEditing(true),
    cancel,
    save,
    saving: updateProfile.isPending,
    draftName,
    setDraftName,
    draftRole,
    setDraftRole,
  };
}
