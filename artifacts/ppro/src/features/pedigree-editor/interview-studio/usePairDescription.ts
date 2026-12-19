import { useMemo } from "react";
import { describePair, pairDescriptionKey, type PairDescription } from "./pair-actions";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

/**
 * `describePair` for the selected pair (null when there is no pair), recomputed
 * only when people, names or links change, not on every drag frame. The description never
 * feeds a commit: linking re-checks against the live canvas, so a position-stale
 * canvas here is safe.
 */
export function usePairDescription(canvas: CanvasData, aId: string | null, bId: string | null): PairDescription | null {
  const key = useMemo(() => (aId && bId ? pairDescriptionKey(canvas) : ""), [canvas, aId, bId]);
  return useMemo(
    () => (aId && bId ? describePair(canvas, aId, bId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on content, not positions, on purpose (see above)
    [key, aId, bId],
  );
}
