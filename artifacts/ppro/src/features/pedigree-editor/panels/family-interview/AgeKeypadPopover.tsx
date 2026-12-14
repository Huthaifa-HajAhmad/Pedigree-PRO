import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatAgeLabel } from "@/lib/ageFormatting";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;
const DECADES = ["20s", "30s", "40s", "50s", "60s", "70s", "80s"] as const;

export interface AgeKeypadChange {
  age?: string;
  deceased?: boolean;
  ageUnknown?: boolean;
}

export interface AgeKeypadPopoverProps {
  age: string;
  deceased?: boolean;
  ageUnknown?: boolean;
  labelPrefix?: string;
  hideDeceasedShortcut?: boolean;
  triggerTestId?: string;
  onChange: (patch: AgeKeypadChange) => void;
}

function appendDigit(current: string, digit: string): string {
  const base = current.endsWith("s") ? "" : current;
  return `${base}${digit}`;
}

function toggleApproxPrefix(current: string): string {
  const withoutDeath = current.startsWith("d. ") ? current.slice(3) : current;
  if (withoutDeath.startsWith("~")) return withoutDeath.slice(1);
  return `~${withoutDeath}`;
}

function applyDeceasedPrefix(current: string): string {
  const stripped = current
    .replace(/^~\s*/, "")
    .replace(/^d\.\s*/, "")
    .replace(/s$/, "");
  return `d. ${stripped}`;
}

function backspaceAge(current: string): string {
  if (!current || current.endsWith("s") || current === "d. ") return "";
  return current.slice(0, -1);
}

interface DraftAgeState {
  age: string;
  deceased: boolean;
  ageUnknown: boolean;
}

interface KeypadDigitGridProps {
  draft: DraftAgeState;
  deceased: boolean;
  hideDeceasedShortcut: boolean;
  onUpdateDraft: (updater: (prev: DraftAgeState) => DraftAgeState) => void;
}

function KeypadDigitGrid({ draft, hideDeceasedShortcut, onUpdateDraft }: KeypadDigitGridProps) {
  return (
    <>
      <div className="grid grid-cols-3 gap-1.5">
        {DIGITS.slice(0, 9).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onUpdateDraft((prev) => ({ ...prev, age: appendDigit(prev.age, d), ageUnknown: false }))}
            className="min-h-[44px] min-w-[44px] rounded-md border border-border bg-card text-sm font-semibold hover:bg-accent"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: toggleApproxPrefix(prev.age), ageUnknown: false }))}
          title="Approximate age"
          className="min-h-[44px] min-w-[44px] rounded-md border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          ~
        </button>
        <button
          type="button"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: appendDigit(prev.age, "0"), ageUnknown: false }))}
          className="min-h-[44px] min-w-[44px] rounded-md border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          0
        </button>
        <button
          type="button"
          aria-label="Backspace"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: backspaceAge(prev.age), ageUnknown: false }))}
          className="min-h-[44px] min-w-[44px] rounded-md border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          ⌫
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {!hideDeceasedShortcut && (
          <button
            type="button"
            aria-pressed={draft.deceased}
            title="Deceased age at death"
            onClick={() =>
              onUpdateDraft((prev) => ({
                ...prev,
                age: applyDeceasedPrefix(prev.age),
                deceased: true,
                ageUnknown: false,
              }))
            }
            className={`min-h-[44px] min-w-[44px] rounded-md border text-xs font-semibold transition-colors ${
              draft.deceased ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-accent"
            }`}
          >
            †
          </button>
        )}
        {DECADES.map((dec) => (
          <button
            key={dec}
            type="button"
            onClick={() => onUpdateDraft((prev) => ({ ...prev, age: dec, ageUnknown: false }))}
            className="min-h-[44px] min-w-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            {dec}
          </button>
        ))}
      </div>
    </>
  );
}

export function AgeKeypadPopover({
  age,
  deceased = false,
  ageUnknown = false,
  labelPrefix = "Age",
  hideDeceasedShortcut = false,
  triggerTestId = "button-age-trigger",
  onChange,
}: AgeKeypadPopoverProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DraftAgeState>({ age, deceased, ageUnknown });

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraft({ age, deceased, ageUnknown });
    }
    setOpen(nextOpen);
  };

  const commitDraft = () => {
    const changed = draft.age !== age || draft.ageUnknown !== ageUnknown || draft.deceased !== deceased;
    if (changed) {
      onChange({
        age: draft.age,
        ageUnknown: draft.ageUnknown,
        ...(draft.deceased !== deceased ? { deceased: draft.deceased } : {}),
      });
    }
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if ((e.target as HTMLElement)?.dataset?.ageCancel === "true") setOpen(false);
      else commitDraft();
    } else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      setDraft((prev) => ({ ...prev, age: appendDigit(prev.age, e.key), ageUnknown: false }));
    } else if (e.key === "Backspace") {
      e.preventDefault();
      setDraft((prev) => ({ ...prev, age: backspaceAge(prev.age), ageUnknown: false }));
    } else if (e.key === "~") {
      e.preventDefault();
      setDraft((prev) => ({ ...prev, age: toggleApproxPrefix(prev.age), ageUnknown: false }));
    }
  };

  const formatted = ageUnknown ? "Unknown" : age ? formatAgeLabel(age) : "Set age";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={triggerTestId}
          aria-label={`${labelPrefix}: ${formatted}`}
          className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent transition-colors"
        >
          <span className="text-muted-foreground">{labelPrefix}</span>
          <span className={age || ageUnknown ? "text-foreground font-semibold tabular-nums" : "text-muted-foreground"}>
            {formatted}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3 space-y-2" onKeyDown={handleKeyDown}>
        <div className="flex items-center justify-between px-2 py-1.5 rounded bg-muted text-xs font-semibold tabular-nums">
          <span className="text-muted-foreground">{labelPrefix}</span>
          <span data-testid="age-keypad-draft">{draft.ageUnknown ? "Unknown" : draft.age || "—"}</span>
        </div>

        <KeypadDigitGrid
          draft={draft}
          deceased={deceased}
          hideDeceasedShortcut={hideDeceasedShortcut}
          onUpdateDraft={setDraft}
        />

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            data-testid="button-age-unknown"
            onClick={() => setDraft((prev) => ({ ...prev, age: "", ageUnknown: true }))}
            className={`min-h-[44px] rounded-md border text-xs font-medium ${
              draft.ageUnknown ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-accent"
            }`}
          >
            Unknown
          </button>
          <button
            type="button"
            onClick={() => setDraft({ age: "", deceased, ageUnknown: false })}
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Clear
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-age-cancel="true"
            onClick={() => setOpen(false)}
            className="min-h-[44px] rounded-md border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={commitDraft}
            className="min-h-[44px] rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
