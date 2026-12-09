import { useState } from "react";
import { useListProfiles, useDeleteProfile } from "@workspace/api-client-react";
import { UserCircle } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { toast } from "@/hooks/use-toast";
import { ProfileCard } from "@/pages/profiles/ProfileCard";
import { ProfileSkeleton, CreateIdentityPanel } from "@/pages/profiles/ProfileStates";

export default function Profiles() {
  const { data: profiles, isLoading } = useListProfiles();
  const deleteProfile = useDeleteProfile();
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const profile = profiles?.[0];

  return (
    <section className="p-6">
      <PageHeader
        icon={UserCircle}
        title="My Profile"
        subtitle="Your profile details and sharing key"
      />

      {isLoading ? <ProfileSkeleton />
        : !profile ? <CreateIdentityPanel />
        : <ProfileCard profile={profile} deleting={deleteProfile.isPending} onDelete={() => setDeleteConfirmOpen(true)} />}

      {profile && (
        <ConfirmDialog
          open={deleteConfirmOpen}
          title="Delete Profile"
          message="Warning: Deleting your profile will permanently remove your digital signature keys and profile data. You will no longer be able to open pedigrees secured by this profile. This action is irreversible, and you will need to create a new profile to continue using the application. Are you sure you want to proceed?"
          confirmLabel="Yes, Delete Profile"
          cancelLabel="Cancel"
          variant="destructive"
          onConfirm={() => {
            deleteProfile.mutate(profile.id, {
              onSuccess: () => {
                setDeleteConfirmOpen(false);
                window.location.reload();
              },
              onError: () => {
                toast({ title: "Could not delete profile", description: "Your profile was not deleted. Try again.", variant: "destructive" });
              }
            });
          }}
          onCancel={() => setDeleteConfirmOpen(false)}
        />
      )}
    </section>
  );
}
