// Form fields for editing a patient: the same fields as registration, without the test ids.
import type { UseFormReturn } from "react-hook-form";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { PatientSexField } from "@/pages/patients/PatientSexField";
import type { PatientFormValues } from "@/pages/patients/patientFormSchema";

export function EditPatientFields({ form }: { form: UseFormReturn<PatientFormValues> }) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField control={form.control} name="firstName" render={({ field }) => (
          <FormItem>
            <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">First Name</FormLabel>
            <FormControl><Input {...field} className="bg-muted border-border text-sm" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="lastName" render={({ field }) => (
          <FormItem>
            <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Last Name</FormLabel>
            <FormControl><Input {...field} className="bg-muted border-border text-sm" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
          <FormItem>
            <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Date of Birth</FormLabel>
            <FormControl><DatePicker value={field.value ?? ""} onChange={field.onChange} maxDate={new Date()} placeholder="Select date..." className="bg-muted border-border text-sm" /></FormControl>
          </FormItem>
        )} />
        <PatientSexField form={form} />
      </div>
      <FormField control={form.control} name="ethnicity" render={({ field }) => (
        <FormItem>
          <FormLabel className="text-xs text-muted-foreground uppercase tracking-wider">Ethnicity</FormLabel>
          <FormControl><Input {...field} className="bg-muted border-border text-sm" /></FormControl>
        </FormItem>
      )} />
    </>
  );
}
