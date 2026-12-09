// Form fields for creating a pedigree: title, the optional patient it belongs to, and notes.
import type { UseFormReturn } from "react-hook-form";
import type { Patient } from "@workspace/api-client-react";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PedigreeFormValues } from "@/pages/pedigrees/pedigreeFormSchema";

interface CreatePedigreeFieldsProps {
  form: UseFormReturn<PedigreeFormValues>;
  patients: Patient[] | undefined;
}

export function CreatePedigreeFields({ form, patients }: CreatePedigreeFieldsProps) {
  return (
    <>
      <FormField control={form.control} name="title" render={({ field }) => (
        <FormItem>
          <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Title</FormLabel>
          <FormControl><Input {...field} data-testid="input-title" className="bg-muted border-border text-sm" /></FormControl>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={form.control} name="patientId" render={({ field }) => (
        <FormItem>
          <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Patient (optional)</FormLabel>
          <Select onValueChange={field.onChange} defaultValue={field.value}>
            <FormControl>
              <SelectTrigger data-testid="select-patient" className="bg-muted border-border text-sm">
                <SelectValue placeholder="Select patient" />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="bg-popover border-border">
              <SelectItem value="none">No patient</SelectItem>
              {patients?.map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.last_name}, {p.first_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormItem>
      )} />
      <FormField control={form.control} name="notes" render={({ field }) => (
        <FormItem>
          <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Notes</FormLabel>
          <FormControl><Input {...field} data-testid="input-notes" className="bg-muted border-border text-sm" /></FormControl>
        </FormItem>
      )} />
    </>
  );
}
