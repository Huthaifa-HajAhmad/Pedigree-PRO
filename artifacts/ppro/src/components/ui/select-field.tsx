import * as React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface SelectFieldOption {
  value: string;
  label: string;
}

interface SelectFieldProps extends Omit<
  React.ComponentPropsWithoutRef<typeof SelectTrigger>,
  "value" | "onChange" | "children"
> {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectFieldOption[];
}

// The list component does not accept an empty string as an option value, so the
// "nothing chosen" option is stored under this name inside this file only.
const EMPTY_VALUE = "__empty__";

/** A dropdown in the app style for a plain list of options. `""` is a valid option value. */
export function SelectField({ value, onValueChange, options, ...triggerProps }: SelectFieldProps) {
  return (
    <Select value={value || EMPTY_VALUE} onValueChange={(next) => onValueChange(next === EMPTY_VALUE ? "" : next)}>
      <SelectTrigger {...triggerProps}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value || EMPTY_VALUE}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
