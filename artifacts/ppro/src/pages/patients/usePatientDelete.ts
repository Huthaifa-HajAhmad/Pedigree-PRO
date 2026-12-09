// Asks the user to confirm deleting a patient, then deletes it.
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeletePatient, queryKeys } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

export function usePatientDelete() {
  const queryClient = useQueryClient();
  const deletePatient = useDeletePatient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmProps, setConfirmProps] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  const requestDelete = (id: number, name: string) => {
    setConfirmProps({
      title: "Delete Patient",
      message: `Delete patient "${name}"? This cannot be undone.`,
      onConfirm: () => {
        deletePatient.mutate(id, {
          onSuccess: () => {
            setConfirmOpen(false);
            queryClient.invalidateQueries({ queryKey: queryKeys.patients });
          },
          onError: () => toast({ title: "Could not delete patient", description: "The patient was not deleted. Try again.", variant: "destructive" }),
        });
      },
    });
    setConfirmOpen(true);
  };

  return { confirmOpen, setConfirmOpen, confirmProps, requestDelete };
}
