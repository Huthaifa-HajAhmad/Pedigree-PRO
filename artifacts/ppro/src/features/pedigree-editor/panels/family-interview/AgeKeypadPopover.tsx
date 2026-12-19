import { useState } from "react";
import { splitAge, qualifiedAge, units, type AgeUnit } from "../../utils/interview-age";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MoveHandle } from "@/features/pedigree-editor/interview-studio/MoveHandle";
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
  return current.startsWith("~") ? current.slice(1) : "~" + current;
}

function backspaceAge(current: string): string {
  if (!current || current.endsWith("s")) return "";
  return current.slice(0, -1);
}

interface DraftAgeState {
  unit: AgeUnit;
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
            className="min-h-[44px] min-w-[44px] rounded-full border border-border bg-card text-sm font-semibold hover:bg-accent"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: toggleApproxPrefix(prev.age), ageUnknown: false }))}
          title="Approximate age"
          className="min-h-[44px] min-w-[44px] rounded-full border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          ~
        </button>
        <button
          type="button"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: appendDigit(prev.age, "0"), ageUnknown: false }))}
          className="min-h-[44px] min-w-[44px] rounded-full border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          0
        </button>
        <button
          type="button"
          aria-label="Backspace"
          onClick={() => onUpdateDraft((prev) => ({ ...prev, age: backspaceAge(prev.age), ageUnknown: false }))}
          className="min-h-[44px] min-w-[44px] rounded-full border border-border bg-card text-sm font-semibold hover:bg-accent"
        >
          ⌫
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {!hideDeceasedShortcut && (
          <button
            type="button"
            aria-pressed={draft.deceased}
            title={draft.deceased ? "Switch to current age" : "Switch to age at death"}
            onClick={() =>
              onUpdateDraft((prev) => ({
                ...prev,
                deceased: !prev.deceased,
              }))
            }
            className={`min-h-[44px] min-w-[44px] rounded-full border text-xs font-semibold transition-colors ${
              draft.deceased ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-accent"
            }`}
          >
            † Died
          </button>
        )}
        {DECADES.map((dec) => (
          <button
            key={dec}
            type="button"
            onClick={() => onUpdateDraft((prev) => ({ ...prev, age: dec, unit: "", ageUnknown: false }))}
            className="min-h-[44px] min-w-[44px] rounded-full border border-border bg-card text-xs font-medium hover:bg-accent"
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
  const initial = () => {
    const { value, unit } = splitAge(age);
    return { age: value, unit, deceased, ageUnknown };
  };
  const [draft, setDraft] = useState<DraftAgeState>(initial);
  const caption = (dead: boolean) => (hideDeceasedShortcut ? labelPrefix : dead ? "Age at death" : "Current age");
  const entered = qualifiedAge(draft.age, draft.unit, draft.deceased);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraft(initial());
    }
    setOpen(nextOpen);
  };

  const commitDraft = () => {
    if (draft.age === "~") return;
    const changed = entered !== age || draft.ageUnknown !== ageUnknown || draft.deceased !== deceased;
    if (changed) {
      onChange({
        age: entered,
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
      const el = e.target as HTMLElement | null;
      if (el?.closest("button") && !el.closest('[data-move-handle="true"], [data-age-done="true"]')) return;
      e.preventDefault();
      commitDraft();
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
          aria-label={`${caption(deceased)}: ${formatted}`}
          className="min-h-[44px] w-full flex items-center justify-between gap-2 px-3 rounded-md border border-border bg-card text-xs font-medium hover:bg-accent transition-colors"
        >
          <span className="whitespace-nowrap text-muted-foreground">{caption(deceased)}</span>
          <span
            className={`whitespace-nowrap ${age || ageUnknown ? "text-foreground font-semibold tabular-nums" : "text-muted-foreground"}`}
          >
            {formatted}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        data-family-panel="true"
        className="w-80 max-h-[min(92dvh,var(--radix-popover-content-available-height))] overflow-y-auto p-3 pt-0 space-y-2"
        onKeyDown={handleKeyDown}
      >
        <MoveHandle label="age keypad" />
        <div className="flex items-center justify-between px-2 py-1.5 rounded bg-muted text-xs font-semibold tabular-nums">
          <span className="text-muted-foreground">{caption(draft.deceased)}</span>
          <span data-testid="age-keypad-draft">{draft.ageUnknown ? "Unknown" : entered || "—"}</span>
        </div>

        <div role="group" aria-label="Age unit" className="grid grid-cols-4 rounded-full *:rounded-full! bg-muted p-1">
          {units.map(([label, unit]) => (
            <button
              key={label}
              type="button"
              aria-pressed={draft.unit === unit}
              className="min-h-11 rounded-full text-xs font-semibold text-muted-foreground aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              onClick={() =>
                setDraft((prev) => ({ ...prev, unit, age: prev.age.endsWith("s") && unit ? "" : prev.age }))
              }
            >
              {label}
            </button>
          ))}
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
            className={`min-h-[44px] rounded-full border text-xs font-medium ${
              draft.ageUnknown ? "border-primary bg-primary/10 text-primary" : "border-border bg-card hover:bg-accent"
            }`}
          >
            Unknown
          </button>
          <button
            type="button"
            onClick={() => setDraft((prev) => ({ ...prev, age: "", ageUnknown: false }))}
            className="min-h-[44px] rounded-full border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Clear
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-age-cancel="true"
            onClick={() => setOpen(false)}
            className="min-h-[44px] rounded-full border border-border bg-card text-xs font-medium hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            data-age-done="true"
            onClick={commitDraft}
            className="min-h-[44px] rounded-full bg-action text-action-foreground surface-action text-xs font-semibold hover:bg-action-hover"
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
