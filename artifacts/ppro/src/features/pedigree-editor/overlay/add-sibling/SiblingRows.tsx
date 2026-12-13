import { X } from "lucide-react";
import React from "react";
import { ClinicalTypeGlyph, type SiblingEntry } from "./types";
import { DatePicker } from "@/components/ui/date-picker";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

type TraitKey = "affected" | "carrier" | "deceased" | "proband";

export interface SiblingRowsProps {
  siblings: SiblingEntry[];
  listRef: React.RefObject<HTMLDivElement | null>;
  updateSibling: (idx: number, patch: Partial<SiblingEntry>) => void;
  deleteSibling: (idx: number) => void;
}

const SEX_OPTIONS: ReadonlyArray<{ value: PedigreeNode["type"]; label: string }> = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "unknown", label: "Unknown sex" },
  { value: "pregnancy", label: "Pregnancy" },
  { value: "sab", label: "Spontaneous abortion (SAB)" },
];

const TRAITS: ReadonlyArray<{ key: TraitKey; label: string }> = [
  { key: "affected", label: "Affected" },
  { key: "carrier", label: "Carrier" },
  { key: "deceased", label: "Deceased" },
  { key: "proband", label: "Proband" },
];

const SEGMENT_GROUP = "inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-border/70 bg-muted/50 shrink-0";

function traitRule(type: PedigreeNode["type"], key: TraitKey): { disabled: boolean; forcedOn: boolean; hint?: string } {
  if (type === "sab") {
    if (key === "deceased") return { disabled: true, forcedOn: true, hint: "Implied by SAB" };
    if (key === "carrier" || key === "proband")
      return { disabled: true, forcedOn: false, hint: "Not applicable to SAB" };
  }
  if (type === "pregnancy" && key === "deceased") {
    return { disabled: true, forcedOn: false, hint: "Record pregnancy loss as SAB" };
  }
  return { disabled: false, forcedOn: false };
}

export function SiblingRows({ siblings, listRef, updateSibling, deleteSibling }: SiblingRowsProps) {
  const toggleTrait = (sb: SiblingEntry, idx: number, key: TraitKey) => {
    const next = !sb[key];
    if (key === "affected") {
      updateSibling(idx, next ? { affected: true, carrier: false } : { affected: false });
    } else if (key === "carrier") {
      updateSibling(idx, next ? { carrier: true, affected: false } : { carrier: false });
    } else {
      updateSibling(idx, { [key]: next });
    }
  };

  return (
    <div ref={listRef} className="space-y-1.5 max-h-[248px] overflow-y-auto">
      {siblings.map((sb, idx) => {
        if (sb.isSource) return null;
        const sibNum = siblings.filter((s, i) => !s.isSource && i <= idx).length;

        return (
          <div
            key={sb.id}
            data-testid={`sibling-row-${sibNum}`}
            className="flex items-center flex-wrap sm:flex-nowrap gap-1.5 rounded-xl border border-border/70 bg-card pl-2.5 pr-1 py-1"
          >
            <span className="w-6 text-[11px] font-semibold text-muted-foreground tabular-nums shrink-0">#{sibNum}</span>

            <div role="group" aria-label={`Sibling ${sibNum} sex`} className={SEGMENT_GROUP}>
              {SEX_OPTIONS.map((opt) => {
                const active = sb.type === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={`${opt.label} for sibling ${sibNum}`}
                    aria-pressed={active}
                    title={opt.label}
                    onClick={() => updateSibling(idx, { type: opt.value })}
                    className={`w-6 h-6 rounded-md border flex items-center justify-center transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.92] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      active
                        ? "bg-card text-foreground border-border/80 shadow-xs"
                        : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/60"
                    }`}
                  >
                    <ClinicalTypeGlyph type={opt.value} size={13} />
                  </button>
                );
              })}
            </div>

            <div role="group" aria-label={`Sibling ${sibNum} clinical status`} className={SEGMENT_GROUP}>
              {TRAITS.map((t) => {
                const rule = traitRule(sb.type, t.key);
                const active = rule.forcedOn || Boolean(sb[t.key]);
                return (
                  <button
                    key={t.key}
                    type="button"
                    disabled={rule.disabled}
                    aria-label={`${t.label} for sibling ${sibNum}`}
                    aria-pressed={active}
                    title={rule.hint ?? t.label}
                    onClick={() => toggleTrait(sb, idx, t.key)}
                    className={`h-6 px-2 rounded-md border text-[11px] font-medium transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                      rule.disabled
                        ? active
                          ? "border-transparent text-muted-foreground/70 cursor-not-allowed"
                          : "border-transparent text-muted-foreground/40 cursor-not-allowed"
                        : active
                          ? "bg-card text-primary border-primary/30 shadow-xs active:scale-[0.96] cursor-pointer"
                          : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card/60 active:scale-[0.96] cursor-pointer"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 min-w-[112px]">
              <DatePicker
                value={sb.dob}
                onChange={(val) => updateSibling(idx, { dob: val })}
                maxDate={new Date()}
                placeholder="Date of birth"
                aria-label={`Sibling ${sibNum} date of birth`}
                className="h-7 w-full text-[11px] px-2 rounded-lg border-border/70 bg-background shadow-none font-normal tabular-nums"
              />
            </div>

            <button
              type="button"
              onClick={() => deleteSibling(idx)}
              aria-label={`Remove sibling ${sibNum}`}
              title="Remove"
              className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-[background-color,color,transform] duration-150 active:scale-[0.92] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
