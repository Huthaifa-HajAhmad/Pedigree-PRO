// Validation rules for the patient form, shared by the register and edit dialogs.
import { z } from "zod";

export const patientFormSchema = z.object({
  firstName: z.string().min(1, "First name required"),
  lastName: z.string().min(1, "Last name required"),
  dateOfBirth: z.string().optional(),
  sex: z.enum(["male", "female", "unknown"]).optional(),
  ethnicity: z.string().optional(),
});

export type PatientFormValues = z.infer<typeof patientFormSchema>;
