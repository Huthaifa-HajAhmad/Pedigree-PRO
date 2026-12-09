// The pedigree create form: its fields, its validation, and how the chosen patient is turned into an id.
import { z } from "zod";

export const pedigreeFormSchema = z.object({
  title: z.string().min(1, "Title required"),
  patientId: z.string().optional(),
  notes: z.string().optional(),
});

export type PedigreeFormValues = z.infer<typeof pedigreeFormSchema>;

// The select uses the sentinel value "none" for "No patient". Passing it to
// parseInt() yields NaN, which then gets bound as a patient_id.
export function toPatientId(patientId: string | undefined): number | null {
  const parsed = patientId && patientId !== "none" ? Number.parseInt(patientId, 10) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
}
