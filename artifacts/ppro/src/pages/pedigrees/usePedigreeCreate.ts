// Form state and save logic for creating a pedigree: it is signed with the active profile, then opened in the editor.
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useCreatePedigree, useListPatients, useListProfiles, queryKeys } from "@workspace/api-client-react";
import { buildNewPedigreeSignature } from "@/lib/new-pedigree-signature";
import { toast } from "@/hooks/use-toast";
import { CLOSED_CREATE_ERROR, failedCreateDialog, type CreateErrorDialog } from "@/lib/create-error-dialog";
import { pedigreeFormSchema, toPatientId, type PedigreeFormValues } from "@/pages/pedigrees/pedigreeFormSchema";

export function usePedigreeCreate(startOpen: boolean, openTab: (id: number, title: string) => void) {
  const [open, setOpen] = useState(startOpen);
  const [errorDialog, setErrorDialog] = useState<CreateErrorDialog>(CLOSED_CREATE_ERROR);
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: patients } = useListPatients();
  const { data: profiles } = useListProfiles();
  const createPedigree = useCreatePedigree();

  const form = useForm<PedigreeFormValues>({
    resolver: zodResolver(pedigreeFormSchema),
    defaultValues: { title: "", patientId: "", notes: "" },
  });

  const onSubmit = async (data: PedigreeFormValues) => {
    const creatorFields = await buildNewPedigreeSignature(profiles?.[0] ?? null).catch(() => {
      toast({ title: "Could not sign the pedigree", description: "Your profile key could not be read. Check your profile and try again.", variant: "destructive" });
      return null;
    });
    if (!creatorFields) return;
    createPedigree.mutate(
      {
        title: data.title,
        patient_id: toPatientId(data.patientId),
        notes: data.notes ?? null,
        ...creatorFields,
      },
      {
        onSuccess: (pedigree) => {
          queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
          openTab(pedigree.id, pedigree.title);
          form.reset();
          setOpen(false);
          navigate(`/pedigrees/${pedigree.id}`);
        },
        onError: (error) =>
          setErrorDialog(failedCreateDialog("Failed to Create Pedigree", "The pedigree could not be created. See details below.", error)),
      }
    );
  };

  return { open, setOpen, form, onSubmit, isSubmitting: createPedigree.isPending, patients, errorDialog, setErrorDialog };
}
