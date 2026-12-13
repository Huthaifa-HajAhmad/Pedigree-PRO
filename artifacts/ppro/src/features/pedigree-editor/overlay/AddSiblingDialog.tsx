import { X } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { SiblingRows } from "./add-sibling/SiblingRows";
import { SibshipStrip } from "./add-sibling/SibshipStrip";
import { ClinicalTypeGlyph, SiblingEntry, makeSibling, sexSummary } from "./add-sibling/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface AddSiblingDialogProps {
  sourceNode: PedigreeNode;
  onConfirm: (siblings: SiblingEntry[]) => void;
  onCancel: () => void;
  autoLabel?: string;
}

const ADD_OPTIONS: ReadonlyArray<{ type: PedigreeNode["type"]; label: string; testId: string }> = [
  { type: "male", label: "Brother", testId: "quick-add-brother" },
  { type: "female", label: "Sister", testId: "quick-add-sister" },
  { type: "unknown", label: "Unknown", testId: "quick-add-unknown" },
];

function parseDobTime(dob?: string): number {
  if (!dob) return Infinity;
  const t = new Date(dob).getTime();
  return Number.isNaN(t) ? Infinity : t;
}

function sortByDob(list: SiblingEntry[]): SiblingEntry[] {
  return [...list].sort((a, b) => {
    const ta = parseDobTime(a.dob);
    const tb = parseDobTime(b.dob);
    if (ta === tb) return 0;
    return ta < tb ? -1 : 1;
  });
}

export function AddSiblingDialog({ sourceNode, onConfirm, onCancel, autoLabel }: AddSiblingDialogProps) {
  const defaultNewType: PedigreeNode["type"] =
    sourceNode.type === "sab" || sourceNode.type === "pregnancy" ? "unknown" : sourceNode.type;
  const displayName = sourceNode.label || autoLabel || sourceNode.notes?.slice(0, 20) || sourceNode.type;

  const [siblings, setSiblings] = useState<SiblingEntry[]>(() =>
    sortByDob([
      {
        id: sourceNode.id,
        type: sourceNode.type,
        dob: sourceNode.dob || "",
        affected: !!sourceNode.affected,
        carrier: !!sourceNode.carrier,
        deceased: !!sourceNode.deceased,
        proband: !!sourceNode.proband,
        condition: sourceNode.condition || "",
        isSource: true,
      },
      makeSibling(defaultNewType),
    ]),
  );
  const [hasManuallyReordered, setHasManuallyReordered] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const firstAddBtnRef = useRef<HTMLButtonElement>(null);
  const prevLenRef = useRef(siblings.length);

  const addSibling = useCallback(
    (type: PedigreeNode["type"]) => {
      setSiblings((prev) => {
        const next = [...prev, makeSibling(type)];
        return hasManuallyReordered ? next : sortByDob(next);
      });
    },
    [hasManuallyReordered],
  );

  const updateSibling = useCallback(
    (idx: number, patch: Partial<SiblingEntry>) => {
      setSiblings((prev) => {
        const updated = prev.map((s, i) => {
          if (i !== idx) {
            // Only one staged sibling may be the proband
            return patch.proband === true && !s.isSource && s.proband ? { ...s, proband: false } : s;
          }
          const merged = { ...s, ...patch };
          if (patch.type === "sab") {
            merged.carrier = false;
            merged.proband = false;
            merged.deceased = true;
          } else if (patch.type === "pregnancy") {
            merged.deceased = false;
          } else if (patch.type && s.type === "sab") {
            merged.deceased = false;
          }
          return merged;
        });
        return !hasManuallyReordered && patch.dob !== undefined ? sortByDob(updated) : updated;
      });
    },
    [hasManuallyReordered],
  );

  // The source anchor (`isSource`) is never removable.
  const deleteSibling = useCallback((idx: number) => {
    setSiblings((prev) => prev.filter((s, i) => i !== idx || Boolean(s.isSource)));
  }, []);

  const moveSibling = useCallback((fromIdx: number, toIdx: number) => {
    setSiblings((prev) => {
      if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (!moved) return prev;
      next.splice(toIdx, 0, moved);
      return next;
    });
    setHasManuallyReordered(true);
  }, []);

  const handleSortByDob = useCallback(() => {
    setSiblings((prev) => sortByDob(prev));
    setHasManuallyReordered(false);
  }, []);

  const newSiblings = siblings.filter((s) => !s.isSource);
  const count = newSiblings.length;
  const hasAnyDob = siblings.some((s) => Boolean(s.dob));
  const stagedProbandSibling = newSiblings.find((s) => s.proband);
  const effectiveStripSiblings = stagedProbandSibling
    ? siblings.map((s) => (s.isSource ? { ...s, proband: false } : s))
    : siblings;

  useEffect(() => {
    if (siblings.length > prevLenRef.current && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
    prevLenRef.current = siblings.length;
  }, [siblings.length]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && count > 0) {
      e.preventDefault();
      onConfirm(siblings);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent
        hideCloseButton
        className="w-[calc(100vw-2rem)] max-w-[640px] p-0 gap-0 overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl flex flex-col max-h-[86vh]"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          firstAddBtnRef.current?.focus();
        }}
        onKeyDown={handleKeyDown}
      >
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <DialogTitle className="text-sm font-semibold tracking-tight text-foreground truncate">
              Add siblings to {displayName}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              Siblings share {displayName}&apos;s parents. Drag a symbol, or focus it and press ← →, to set birth order.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <button
              type="button"
              aria-label="Close"
              className="-mr-1.5 -mt-0.5 w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-[background-color,color,transform] duration-150 active:scale-[0.92] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </DialogClose>
        </header>

        <div className="px-5 pb-4 space-y-2.5 overflow-y-auto min-h-0 flex-1">
          <SibshipStrip
            siblings={effectiveStripSiblings}
            displayName={displayName}
            onMove={moveSibling}
            showSortByDob={hasManuallyReordered && hasAnyDob}
            onSortByDob={handleSortByDob}
          />

          <SiblingRows
            siblings={siblings}
            listRef={listRef}
            updateSibling={updateSibling}
            deleteSibling={deleteSibling}
          />

          {stagedProbandSibling && (
            <p className="text-[11px] text-amber-700 dark:text-amber-400">
              {sourceNode.proband
                ? `Proband designation will move from ${displayName} to this sibling.`
                : "Marking a sibling as proband replaces any existing proband on this pedigree."}
            </p>
          )}

          <div role="group" aria-label="Add a sibling" className="flex items-center flex-wrap gap-1.5 pt-0.5">
            {count === 0 && <span className="text-xs text-muted-foreground mr-1">Add at least one sibling:</span>}
            {ADD_OPTIONS.map((opt, idx) => (
              <button
                key={opt.type}
                ref={idx === 0 ? firstAddBtnRef : undefined}
                type="button"
                data-testid={opt.testId}
                onClick={() => addSibling(opt.type)}
                className="h-7 pl-2 pr-2.5 rounded-lg border border-dashed border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:border-solid hover:border-border hover:bg-card inline-flex items-center gap-1.5 transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <ClinicalTypeGlyph type={opt.type} size={12} />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <footer className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border/70 bg-muted/30">
          <span className="sr-only" aria-live="polite">
            {count} {count === 1 ? "sibling" : "siblings"} staged: {sexSummary(newSiblings)}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            data-testid="confirm-add-siblings"
            title="Ctrl+Enter"
            onClick={() => onConfirm(siblings)}
            disabled={count === 0}
          >
            {count === 0 ? "Add siblings" : `Add ${count} ${count === 1 ? "sibling" : "siblings"}`}
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
