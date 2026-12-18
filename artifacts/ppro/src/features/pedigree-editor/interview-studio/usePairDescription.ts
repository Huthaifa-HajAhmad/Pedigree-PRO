import { useMemo } from "react";
import { describePair, pairTopologyKey, type PairDescription } from "./pair-actions";
import type { CanvasData } from "@/features/pedigree-editor/canvas/types";

/**
 * `describePair` for the selected pair (null when there is no pair), recomputed
 * only when people or links change, not on every drag frame. The description never
 * feeds a commit: linking re-checks against the live canvas, so a position-stale
 * canvas here is safe.
 */
export function usePairDescription(canvas: CanvasData, aId: string | null, bId: string | null): PairDescription | null {
  const key = useMemo(() => (aId && bId ? pairTopologyKey(canvas) : ""), [canvas, aId, bId]);
  return useMemo(
    () => (aId && bId ? describePair(canvas, aId, bId) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on topology on purpose (see above)
    [key, aId, bId],
  );
}
