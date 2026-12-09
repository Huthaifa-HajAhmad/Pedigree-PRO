import { ChevronsUpDown } from "lucide-react";

export const ROLE_OPTIONS = [
  "Clinical Geneticist",
  "Genetic Counselor",
  "Rare Disease Specialist",
  "Pedigree Analyst",
  "Medical Oncologist",
  "Pediatrician",
  "Research Fellow",
  "Other Specialist",
];

export const OTHER_SPECIALIST = "Other Specialist";

/** The display name input. */
export function OnboardingNameField({ name, onChange }: { name: string; onChange: (name: string) => void }) {
  return (
    <div>
      <label htmlFor="onboarding-display-name" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        Display Name
      </label>
      <input
        id="onboarding-display-name"
        type="text"
        value={name}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors"
        placeholder="Dr. Sarah Chen"
        autoFocus
        required
      />
    </div>
  );
}

/** The role dropdown, plus a text box for a custom role when "Other Specialist" is picked. */
export function OnboardingRoleField({
  selectedRole, onRoleChange, customRole, onCustomRoleChange,
}: {
  selectedRole: string;
  onRoleChange: (role: string) => void;
  customRole: string;
  onCustomRoleChange: (role: string) => void;
}) {
  const isOther = selectedRole === OTHER_SPECIALIST;
  return (
    <div>
      <label htmlFor="onboarding-role" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
        Role / Specialty
      </label>
      <div className="relative">
        <select
          id="onboarding-role"
          value={selectedRole}
          onChange={(e) => onRoleChange(e.target.value)}
          className="w-full bg-muted border border-border rounded-lg pl-3 pr-10 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors appearance-none cursor-pointer"
        >
          {ROLE_OPTIONS.map((role) => (
            <option key={role} value={role}>{role}</option>
          ))}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground/60">
          <ChevronsUpDown className="w-4 h-4" />
        </div>
      </div>

      {isOther && (
        <div className="mt-3 animate-in fade-in slide-in-from-top-1 duration-150">
          <label htmlFor="onboarding-custom-role" className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
            Custom Specialty / Role
          </label>
          <input
            id="onboarding-custom-role"
            type="text"
            value={customRole}
            onChange={(e) => onCustomRoleChange(e.target.value)}
            className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 transition-colors"
            placeholder="e.g. Cardiologist"
            required
            autoFocus
          />
        </div>
      )}
    </div>
  );
}
