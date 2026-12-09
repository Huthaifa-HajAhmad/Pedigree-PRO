// Form state and save logic for registering a new patient, including the error dialog when saving fails.
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useCreatePatient, queryKeys } from "@workspace/api-client-react";
import { patientFormSchema, type PatientFormValues } from "@/pages/patients/patientFormSchema";
import { CLOSED_CREATE_ERROR, failedCreateDialog, type CreateErrorDialog } from "@/lib/create-error-dialog";

export function usePatientCreate(startOpen: boolean) {
  const [dialogOpen, setDialogOpen] = useState(startOpen);
  const [errorDialog, setErrorDialog] = useState<CreateErrorDialog>(CLOSED_CREATE_ERROR);
  const queryClient = useQueryClient();
  const createPatient = useCreatePatient();

  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: { firstName: "", lastName: "", dateOfBirth: "", sex: undefined, ethnicity: "" },
  });

  const onSubmit = (data: PatientFormValues) => {
    createPatient.mutate(
      {
        first_name: data.firstName,
        last_name: data.lastName,
        date_of_birth: data.dateOfBirth ?? undefined,
        sex: data.sex ?? undefined,
        ethnicity: data.ethnicity ?? undefined,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: queryKeys.patients });
          form.reset();
          setDialogOpen(false);
        },
        onError: (error) =>
          setErrorDialog(
            failedCreateDialog("Failed to Register Patient", "The patient could not be registered. See details below.", error)
          ),
      }
    );
  };

  return {
    dialogOpen,
    setDialogOpen,
    form,
    onSubmit,
    isSubmitting: createPatient.isPending,
    errorDialog,
    setErrorDialog,
  };
}
