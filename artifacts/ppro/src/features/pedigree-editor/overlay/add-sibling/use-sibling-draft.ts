import { useCallback, useState } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { makeSibling, type SiblingEntry } from "./types";
import { buildInitialSiblings, sortByDob } from "./sibling-order";

/**
 * The list being edited in the dialog. Until the user drags a row by hand,
 * new and changed rows keep the list sorted by date of birth.
 */
export function useSiblingDraft(sourceNode: PedigreeNode) {
  const [siblings, setSiblings] = useState<SiblingEntry[]>(() => buildInitialSiblings(sourceNode));
  const [hasManuallyReordered, setHasManuallyReordered] = useState(false);

  const handleAddSibling = useCallback((types: Array<PedigreeNode["type"]>) => {
    setSiblings((prev) => {
      const next = [...prev, ...types.map(makeSibling)];
      return hasManuallyReordered ? next : sortByDob(next);
    });
  }, [hasManuallyReordered]);

  const updateSibling = useCallback((idx: number, patch: Partial<SiblingEntry>) => {
    setSiblings((prev) => {
      const updated = prev.map((s, i) => i === idx ? { ...s, ...patch } : s);
      if (!hasManuallyReordered && patch.dob !== undefined) return sortByDob(updated);
      return updated;
    });
  }, [hasManuallyReordered]);

  const deleteSibling = useCallback((idx: number) => {
    setSiblings((prev) => prev.filter((s, i) => i !== idx && !s.isSource));
  }, []);

  const clearStaged = () => {
    setSiblings(siblings.filter((s) => s.isSource));
  };

  return {
    siblings,
    setSiblings,
    markReordered: () => setHasManuallyReordered(true),
    handleAddSibling,
    updateSibling,
    deleteSibling,
    clearStaged,
  };
}
