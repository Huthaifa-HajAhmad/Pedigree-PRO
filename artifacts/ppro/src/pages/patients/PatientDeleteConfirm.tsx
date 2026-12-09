// The "Delete" confirmation shown after a patient's delete button is pressed.
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import type { usePatientDelete } from "@/pages/patients/usePatientDelete";

export function PatientDeleteConfirm({ remove }: { remove: ReturnType<typeof usePatientDelete> }) {
  if (!remove.confirmProps) return null;

  return (
    <ConfirmDialog
      open={remove.confirmOpen}
      title={remove.confirmProps.title}
      message={remove.confirmProps.message}
      variant="destructive"
      confirmLabel="Delete"
      onConfirm={remove.confirmProps.onConfirm}
      onCancel={() => remove.setConfirmOpen(false)}
    />
  );
}
