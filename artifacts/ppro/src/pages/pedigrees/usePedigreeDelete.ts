// Asks the user to confirm deleting a pedigree, then deletes it and closes its open tab.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeletePedigree, queryKeys } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

export function usePedigreeDelete(closeTab: (id: number) => void) {
  const queryClient = useQueryClient();
  const deletePedigree = useDeletePedigree();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmProps, setConfirmProps] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  const requestDelete = (id: number, title: string) => {
    setConfirmProps({
      title: "Delete Pedigree",
      message: `Delete "${title}"? This cannot be undone.`,
      onConfirm: () => {
        deletePedigree.mutate(id, {
          onSuccess: () => {
            setConfirmOpen(false);
            queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
            closeTab(id);
          },
          onError: () => {
            toast({ title: "Could not delete pedigree", description: `"${title}" was not deleted. Try again.`, variant: "destructive" });
          },
        });
      },
    });
    setConfirmOpen(true);
  };

  return { confirmOpen, setConfirmOpen, confirmProps, requestDelete };
}
