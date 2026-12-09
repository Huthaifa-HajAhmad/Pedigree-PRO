// The "New Patient" button and its registration dialog.
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormLayout } from "@/components/shared/FormLayout";
import { CreatePatientFields } from "@/pages/patients/CreatePatientFields";
import type { usePatientCreate } from "@/pages/patients/usePatientCreate";

export function CreatePatientDialog({ create }: { create: ReturnType<typeof usePatientCreate> }) {
  return (
    <FormLayout
      open={create.dialogOpen}
      onOpenChange={create.setDialogOpen}
      title="Register Patient"
      submitLabel="Register Patient"
      form={create.form}
      onSubmit={create.onSubmit}
      isSubmitting={create.isSubmitting}
      trigger={
        <Button data-testid="button-create-patient">
          <Plus className="w-4 h-4" />
          New Patient
        </Button>
      }
    >
      <CreatePatientFields form={create.form} />
    </FormLayout>
  );
}
