import { useState } from "react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Check } from "lucide-react";
import { ChevronIcon } from "./ChevronIcon";
import { SiblingEntry, renderMiniTraitIcon } from "./types";

export interface TraitsSelectProps {
  sibling: SiblingEntry;
  onChange: (patch: Partial<SiblingEntry>) => void;
}

const TRAITS = [
  { key: "affected" as const, label: "Affected" },
  { key: "carrier" as const, label: "Carrier" },
  { key: "deceased" as const, label: "Deceased" },
  { key: "proband" as const, label: "Proband" },
];

export function TraitsSelect({ sibling, onChange }: TraitsSelectProps) {
  const [isOpen, setIsOpen] = useState(false);

  const activeTraits = TRAITS.filter((t) => sibling[t.key]);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-full h-8 flex items-center justify-between gap-1.5 px-2.5 rounded-lg border border-border bg-background hover:bg-accent/50 text-[11px] font-medium transition-colors focus:outline-none focus:border-muted-foreground/45 focus-visible:outline-none focus-visible:ring-0"
        >
          <TraitSummary sibling={sibling} activeTraits={activeTraits} />
          <ChevronIcon open={isOpen} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[160px] p-1 text-[11px] bg-popover border border-border shadow-md rounded-lg space-y-0.5" align="start" sideOffset={4}>
        {TRAITS.map((t) => (
          <TraitOption key={t.key} sibling={sibling} traitKey={t.key} label={t.label} onChange={onChange} />
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** The closed trigger's text: the first active trait, a "+N" count for the rest, or "Normal". */
function TraitSummary({ sibling, activeTraits }: { sibling: SiblingEntry; activeTraits: typeof TRAITS }) {
  const firstActive = activeTraits[0];
  return (
    <div className="flex items-center gap-1 truncate max-w-[calc(100%-14px)]">
      {firstActive ? (
        activeTraits.length === 1 ? (
          <span className="inline-flex items-center gap-1 bg-primary/10 text-primary border border-primary/20 px-1 py-0.5 rounded text-[9px] font-bold">
            {renderMiniTraitIcon(sibling.type, firstActive.key)}
            <span>{firstActive.label}</span>
          </span>
        ) : (
          <div className="flex items-center gap-1">
            <span className="inline-flex items-center gap-1 bg-primary/10 text-primary border border-primary/20 px-1 py-0.5 rounded text-[9px] font-bold">
              {renderMiniTraitIcon(sibling.type, firstActive.key)}
              <span>{firstActive.label}</span>
            </span>
            <span className="inline-flex items-center bg-muted text-muted-foreground border border-border px-1 py-0.5 rounded text-[9px] font-bold">
              +{activeTraits.length - 1}
            </span>
          </div>
        )
      ) : (
        <span className="text-muted-foreground/60 italic text-[11px]">Normal</span>
      )}
    </div>
  );
}

/** One checkable trait row in the open list. Clicking it flips that trait. */
function TraitOption({ sibling, traitKey, label, onChange }: {
  sibling: SiblingEntry;
  traitKey: (typeof TRAITS)[number]["key"];
  label: string;
  onChange: (patch: Partial<SiblingEntry>) => void;
}) {
  const isActive = !!sibling[traitKey];
  return (
    <button
      type="button"
      onClick={() => {
        onChange({ [traitKey]: !sibling[traitKey] });
      }}
      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-left transition-all duration-150 text-[11px] font-medium focus-visible:outline-none ${
        isActive
          ? "bg-primary/10 text-primary font-semibold hover:bg-primary/15"
          : "text-foreground/80 hover:bg-accent hover:text-accent-foreground"
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="shrink-0 flex items-center justify-center w-4 h-4">
          {renderMiniTraitIcon(sibling.type, traitKey, 14)}
        </span>
        <span>{label}</span>
      </div>
      {isActive && (
        <Check className="w-3.5 h-3.5 text-primary shrink-0" />
      )}
    </button>
  );
}
