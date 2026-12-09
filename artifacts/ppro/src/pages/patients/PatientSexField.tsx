// The Sex dropdown on the patient form, shared by the register and edit forms.
import type { UseFormReturn } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PatientFormValues } from "@/pages/patients/patientFormSchema";

interface PatientSexFieldProps {
  form: UseFormReturn<PatientFormValues>;
  testId?: string;
}

export function PatientSexField({ form, testId }: PatientSexFieldProps) {
  return (
    <FormField control={form.control} name="sex" render={({ field }) => (
      <FormItem>
        <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Sex</FormLabel>
        <Select onValueChange={field.onChange} defaultValue={field.value}>
          <FormControl>
            <SelectTrigger data-testid={testId} className="bg-muted border-border text-sm">
              <SelectValue placeholder="Select" />
            </SelectTrigger>
          </FormControl>
          <SelectContent className="bg-popover border-border">
            <SelectItem value="male">Male</SelectItem>
            <SelectItem value="female">Female</SelectItem>
            <SelectItem value="unknown">Unknown</SelectItem>
          </SelectContent>
        </Select>
      </FormItem>
    )} />
  );
}
