import { useId } from "react";
import type { PhenotypeStatus } from "@/lib/risk-phenotype";

const OPTIONS: { value: PhenotypeStatus; label: string }[] = [
  { value: "affected", label: "Affected" },
  { value: "unaffected", label: "Unaffected" },
  { value: "unknown", label: "Unknown (not examined)" },
];

const NOT_RECORDED_NOTE = "Not recorded — risk figures use the Status setting below.";

// Recorded phenotype. `undefined` means no status is stored: no option is selected and the note says so.
// Native radio buttons keep it usable by keyboard and screen readers.
export function PhenotypeStatusControl({
  value, onChange,
}: {
  value: PhenotypeStatus | undefined;
  onChange: (status: PhenotypeStatus | undefined) => void;
}) {
  const groupName = useId();
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs text-muted-foreground uppercase tracking-wider mb-1.5">Phenotype</legend>
      <div className="flex flex-col gap-1">
        {OPTIONS.map((option) => (
          <label key={option.value} className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
            <input
              type="radio"
              name={groupName}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="accent-primary"
            />
            {option.label}
          </label>
        ))}
      </div>
      {value === undefined ? (
        <p className="text-[10px] text-muted-foreground">{NOT_RECORDED_NOTE}</p>
      ) : (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          className="self-start text-[10px] text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded"
        >
          Clear
        </button>
      )}
    </fieldset>
  );
}
