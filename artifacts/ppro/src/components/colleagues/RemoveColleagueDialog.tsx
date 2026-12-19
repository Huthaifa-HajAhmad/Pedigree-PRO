import { useDeleteColleague, type Colleague } from "@workspace/api-client-react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

interface RemoveColleagueDialogProps {
  colleague: Colleague;
  onClose: () => void;
}

export function RemoveColleagueDialog({ colleague, onClose }: RemoveColleagueDialogProps) {
  const remove = useDeleteColleague();
  const name = colleague.display_name;

  return (
    <ConfirmDialog
      open
      title={colleague.invite ? "Cancel invite" : "Remove colleague"}
      message={
        colleague.invite
          ? `The invite link for ${name} will stop working.`
          : `${name} will leave your list. Links you already sent them keep working until they expire or you revoke them.`
      }
      variant="destructive"
      confirmLabel={colleague.invite ? "Cancel invite" : "Remove"}
      cancelLabel="Keep"
      isPending={remove.isPending}
      onConfirm={() => remove.mutate(colleague, { onSuccess: onClose })}
      onCancel={onClose}
    >
      {remove.isError && (
        <p role="alert" className="text-xs text-destructive">
          Nothing was removed. {remove.error.message}
        </p>
      )}
    </ConfirmDialog>
  );
}
