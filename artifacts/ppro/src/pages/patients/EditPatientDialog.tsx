// Dialog for editing an existing patient. It has no trigger; the patient table opens it.
import { FormLayout } from "@/components/shared/FormLayout";
import { EditPatientFields } from "@/pages/patients/EditPatientFields";
import type { usePatientEdit } from "@/pages/patients/usePatientEdit";

export function EditPatientDialog({ edit }: { edit: ReturnType<typeof usePatientEdit> }) {
  return (
    <FormLayout
      open={edit.editOpen}
      onOpenChange={edit.setEditOpen}
      title="Edit Patient"
      submitLabel="Save Changes"
      form={edit.editForm}
      onSubmit={edit.onEditSubmit}
      isSubmitting={edit.isSubmitting}
      trigger={<></>}
    >
      <EditPatientFields form={edit.editForm} />
    </FormLayout>
  );
}
