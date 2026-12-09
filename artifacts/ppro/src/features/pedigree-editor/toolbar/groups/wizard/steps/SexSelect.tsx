import { ChevronsUpDown } from "lucide-react";
import type { WizardSex } from "./types";

/** Biological sex dropdown with a chevron icon. The label is rendered by the caller. */
export function SexSelect({ value, onChange }: { value: WizardSex; onChange: (v: WizardSex) => void }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as WizardSex)}
        className="w-full bg-muted border border-border rounded-lg pl-3 pr-10 py-2 text-sm outline-none focus:border-primary transition-colors appearance-none cursor-pointer font-medium"
      >
        <option value="male">Male (Square)</option>
        <option value="female">Female (Circle)</option>
        <option value="unknown">Unknown (Diamond)</option>
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-muted-foreground/60">
        <ChevronsUpDown className="w-4 h-4" />
      </div>
    </div>
  );
}
