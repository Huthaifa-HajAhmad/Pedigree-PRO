import { Shield } from "lucide-react";
import { useCreateProfile } from "@workspace/api-client-react";
import { Skeleton } from "@/components/shared/Skeleton";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";

/** Placeholder lines shown while the profile loads. */
export function ProfileSkeleton() {
  return (
    <div className="border border-border rounded-lg bg-card p-6 space-y-6">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-4 w-72" />
      <Skeleton className="h-4 w-56" />
      <Skeleton className="h-4 w-64" />
    </div>
  );
}

/** Shown when this device has no profile yet. The button creates a default one. */
export function CreateIdentityPanel() {
  const createProfile = useCreateProfile();
  return (
    <div className="border border-border rounded-lg bg-card p-8 text-center">
      <Shield className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
      <p className="text-muted-foreground text-sm mb-4">No identity found on this device.</p>
      <Button
        onClick={() => createProfile.mutate({ display_name: "User", role_label: "Clinical Geneticist" }, {
          onError: () => toast({ title: "Could not create identity", description: "No profile was created. Try again.", variant: "destructive" }),
        })}
        disabled={createProfile.isPending}
      >
        {createProfile.isPending ? "Creating…" : "Create Identity"}
      </Button>
    </div>
  );
}
