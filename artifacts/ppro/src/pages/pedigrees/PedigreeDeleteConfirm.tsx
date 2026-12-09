// The "Delete" confirmation shown after a pedigree's delete button is pressed.
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import type { usePedigreeDelete } from "@/pages/pedigrees/usePedigreeDelete";

export function PedigreeDeleteConfirm({ remove }: { remove: ReturnType<typeof usePedigreeDelete> }) {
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
