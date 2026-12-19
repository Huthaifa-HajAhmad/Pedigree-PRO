import { Plus, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { AgeKeypadPopover } from "./AgeKeypadPopover";
import { HpoSuggestionsDropdown, useHpoAutocomplete } from "./HpoSuggestions";
import type { CanvasData, PedigreeFeature, PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { promoteNodeAndPathToProband } from "@/features/pedigree-editor/utils/base-family";
import { getNodeFeatures, syncConditionSummary } from "@/features/pedigree-editor/utils/features";

export interface FamilyFeatureChip {
  text: string;
  hpoId?: string;
}

export interface FeatureChipsEditorProps {
  node: PedigreeNode;
  familyFeatureChips: FamilyFeatureChip[];
  onUpdateNode: (nodeId: string, updater: (node: PedigreeNode) => PedigreeNode) => void;
  onUpdateCanvas?: (updater: (prev: CanvasData) => CanvasData) => void;
}

let featSeq = 0;
function nextFeatureId(): string {
  featSeq += 1;
  return `feat_${Date.now()}_${featSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

function sameFeature(a: { text: string; hpoId?: string }, b: { text: string; hpoId?: string }): boolean {
  if (a.hpoId && b.hpoId) return a.hpoId === b.hpoId;
  return a.text.trim().toLowerCase() === b.text.trim().toLowerCase();
}

function applyNodeFeatures(node: PedigreeNode, nextFeatures: PedigreeFeature[]): PedigreeNode {
  return {
    ...node,
    isPlaceholder: false,
    features: nextFeatures,
    condition: syncConditionSummary(nextFeatures),
  };
}

function appendChipIfMissing(
  chips: readonly FamilyFeatureChip[] | undefined,
  chip: FamilyFeatureChip,
): FamilyFeatureChip[] {
  const existing = chips ?? [];
  if (existing.some((c) => sameFeature(c, chip))) return [...existing];
  return [...existing, chip];
}

export function FeatureChipsEditor({
  node,
  familyFeatureChips,
  onUpdateNode,
  onUpdateCanvas,
}: FeatureChipsEditorProps) {
  const [draft, setDraft] = useState("");
  const listboxId = useId();
  const comboContainerRef = useRef<HTMLDivElement>(null);
  const currentFeatures = getNodeFeatures(node);

  const commitFeatures = (nextFeatures: PedigreeFeature[], newChip?: FamilyFeatureChip) => {
    if (onUpdateCanvas) {
      onUpdateCanvas((prev) => {
        const promoted = promoteNodeAndPathToProband(prev, node.id);
        return {
          ...promoted,
          ...(newChip ? { familyFeatureChips: appendChipIfMissing(promoted.familyFeatureChips, newChip) } : {}),
          nodes: promoted.nodes.map((n) => (n.id === node.id ? applyNodeFeatures(n, nextFeatures) : n)),
        };
      });
    } else {
      onUpdateNode(node.id, (n) => applyNodeFeatures(n, nextFeatures));
    }
  };

  const handleToggleChip = (chip: FamilyFeatureChip) => {
    const exists = currentFeatures.some((f) => sameFeature(f, chip));
    const nextFeatures = exists
      ? currentFeatures.filter((f) => !sameFeature(f, chip))
      : [...currentFeatures, { id: nextFeatureId(), text: chip.text, ...(chip.hpoId ? { hpoId: chip.hpoId } : {}) }];
    commitFeatures(nextFeatures);
  };

  const handleAddFeature = (text: string, hpoId?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const chip: FamilyFeatureChip = { text: trimmed, ...(hpoId ? { hpoId } : {}) };
    if (currentFeatures.some((f) => sameFeature(f, chip))) {
      setDraft("");
      return;
    }
    const nextFeatures: PedigreeFeature[] = [
      ...currentFeatures,
      { id: nextFeatureId(), text: trimmed, ...(hpoId ? { hpoId } : {}) },
    ];
    commitFeatures(nextFeatures, chip);
    setDraft("");
  };

  const hpo = useHpoAutocomplete({ draft, onCommit: handleAddFeature });

  const handleUpdateOnset = (featureId: string, onsetAge: string | undefined) => {
    const nextFeatures = currentFeatures.map((f) => {
      if (f.id !== featureId) return f;
      if (!onsetAge) {
        const { onsetAge: _, ...rest } = f;
        return rest;
      }
      return { ...f, onsetAge };
    });
    commitFeatures(nextFeatures);
  };

  return (
    <div className="space-y-2 pt-1">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Phenotypes / Features
      </div>

      {familyFeatureChips.length > 0 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Family feature chips">
          {familyFeatureChips.map((chip, idx) => {
            const active = currentFeatures.some((f) => sameFeature(f, chip));
            return (
              <button
                key={`${chip.hpoId ?? ""}:${chip.text}`}
                type="button"
                data-testid={`chip-family-feature-${idx}`}
                aria-pressed={active}
                onClick={() => handleToggleChip(chip)}
                className={`min-h-[44px] px-2.5 rounded-full border text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {chip.text}
              </button>
            );
          })}
        </div>
      )}

      {currentFeatures.length > 0 && (
        <div className="space-y-1.5">
          {currentFeatures.map((feat, idx) => (
            <div
              key={feat.id}
              className="flex items-center justify-between gap-1.5 rounded-md border border-border bg-muted/30 px-2 py-1"
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-foreground truncate">{feat.text}</div>
                {feat.hpoId && <div className="text-[10px] text-muted-foreground">{feat.hpoId}</div>}
              </div>
              <div className="w-28 shrink-0">
                <AgeKeypadPopover
                  age={feat.onsetAge === "unknown" ? "" : (feat.onsetAge ?? "")}
                  ageUnknown={feat.onsetAge === "unknown"}
                  labelPrefix="Onset"
                  hideDeceasedShortcut
                  triggerTestId={`button-onset-trigger-${idx}`}
                  onChange={(patch) => {
                    if (patch.ageUnknown) handleUpdateOnset(feat.id, "unknown");
                    else if (patch.age !== undefined) handleUpdateOnset(feat.id, patch.age || undefined);
                  }}
                />
              </div>
              <button
                type="button"
                aria-label={`Remove ${feat.text}`}
                onClick={() => commitFeatures(currentFeatures.filter((f) => f.id !== feat.id))}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        ref={comboContainerRef}
        className="relative"
        onBlur={(e) => {
          if (!comboContainerRef.current?.contains(e.relatedTarget as Node | null)) {
            hpo.close();
          }
        }}
      >
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={hpo.isOpen}
            aria-controls={hpo.isOpen ? listboxId : undefined}
            aria-activedescendant={
              hpo.isOpen && hpo.activeIndex >= 0 ? `${listboxId}-opt-${hpo.activeIndex}` : undefined
            }
            value={draft}
            onFocus={hpo.onInputFocus}
            onChange={(e) => {
              const next = e.target.value;
              setDraft(next);
              hpo.onInputChange(next);
            }}
            onKeyDown={hpo.handleKeyDown}
            placeholder="+ Add feature"
            aria-label="Add phenotype or feature"
            className="min-h-[44px] flex-1 rounded-md border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => handleAddFeature(draft)}
            aria-label="Add feature"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-md border border-border bg-card hover:bg-accent"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        {hpo.isOpen && (
          <HpoSuggestionsDropdown
            listboxId={listboxId}
            suggestions={hpo.suggestions}
            activeIndex={hpo.activeIndex}
            version={hpo.version}
            licenseUrl={hpo.licenseUrl}
            onSelect={hpo.selectSuggestion}
          />
        )}
      </div>
    </div>
  );
}
