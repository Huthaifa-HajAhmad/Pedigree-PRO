import type { useUpdatePedigree } from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

type UpdatePedigreeMutation = Pick<ReturnType<typeof useUpdatePedigree>, "mutateAsync">;

/**
 * Saves the title and patient the user chose. The file itself is already imported at this point,
 * so a failure is reported but does not undo the import. Returns the title the pedigree ends up with.
 */
export async function applyChosenFields(
  update: UpdatePedigreeMutation,
  pedigreeId: number,
  importedTitle: string,
  chosenTitle: string,
  patientId: string,
): Promise<string> {
  if (chosenTitle === importedTitle && !patientId) return importedTitle;
  try {
    const updated = await update.mutateAsync({
      id: pedigreeId,
      input: { title: chosenTitle, patient_id: patientId ? parseInt(patientId, 10) : undefined },
    });
    return updated.title;
  } catch {
    toast({
      title: "Imported, but the title or patient was not saved",
      description: "The pedigree was imported with the title from the file. Change it from the pedigree page.",
      variant: "destructive",
    });
    return importedTitle;
  }
}
