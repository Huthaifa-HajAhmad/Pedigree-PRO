// Form state and save logic for editing an existing patient.
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useUpdatePatient, queryKeys, type Patient } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";
import { patientFormSchema, type PatientFormValues } from "@/pages/patients/patientFormSchema";

export function usePatientEdit() {
  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const editForm = useForm<PatientFormValues>({ resolver: zodResolver(patientFormSchema) });
  const updatePatient = useUpdatePatient();

  const openEdit = (p: Patient) => {
    setEditingId(p.id);
    editForm.reset({ firstName: p.first_name, lastName: p.last_name, dateOfBirth: p.date_of_birth ?? "", sex: (p.sex ?? undefined) as PatientFormValues["sex"], ethnicity: p.ethnicity ?? "" });
    setEditOpen(true);
  };

  const onEditSubmit = (data: PatientFormValues) => {
    if (editingId === null) return;
    updatePatient.mutate({ id: editingId, input: { first_name: data.firstName, last_name: data.lastName, date_of_birth: data.dateOfBirth ?? null, sex: data.sex ?? null, ethnicity: data.ethnicity ?? null } }, {
      onSuccess: () => { queryClient.invalidateQueries({ queryKey: queryKeys.patients }); setEditOpen(false); setEditingId(null); },
      onError: () => toast({ title: "Could not save patient", description: "The changes were not saved. Try again.", variant: "destructive" }),
    });
  };

  return { editOpen, setEditOpen, editForm, openEdit, onEditSubmit, isSubmitting: updatePatient.isPending };
}
