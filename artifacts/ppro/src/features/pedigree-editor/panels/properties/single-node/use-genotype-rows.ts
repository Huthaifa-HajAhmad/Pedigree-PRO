import { useEffect, useRef, useState } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export type GenotypeRowsState = {
  rowsCount: number;
  setRowsCount: Dispatch<SetStateAction<number>>;
  pendingFocus: RefObject<number | null>;
};

/** Tracks how many genotype rows the panel shows, and focuses a row that was just added. */
export function useGenotypeRows(node: PedigreeNode): GenotypeRowsState {
  const [rowsCount, setRowsCount] = useState(1);
  const pendingFocus = useRef<number | null>(null);

  useEffect(() => {
    let count = 1;
    if (node.genotype2 !== undefined) {
      count = 2;
    }
    if (node.additionalGenotypes && node.additionalGenotypes.length > 0) {
      count = 2 + node.additionalGenotypes.length;
    }
    setRowsCount(count);
  }, [node.id, node.genotype2, node.additionalGenotypes]);

  // Focus the freshly added genotype row so typing can continue immediately.
  useEffect(() => {
    const idx = pendingFocus.current;
    if (idx === null) return;
    pendingFocus.current = null;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`prop-node-genotype-${idx}`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [rowsCount]);

  return { rowsCount, setRowsCount, pendingFocus };
}
