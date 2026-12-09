import { useMemo } from "react";
import type { CanvasData } from "./types";
import { labelShiftMap } from "./label-shift";

/** The sideways label moves for the canvas. They are rebuilt when people, lines, offsets or automatic labels change. */
export function useLabelShifts(
  canvas: CanvasData,
  familyOffsets: Map<string, number>,
  showAutoLabels: boolean,
  autoLabels: Map<string, string>,
) {
  return useMemo(
    () => labelShiftMap(canvas.nodes, canvas.edges, { offsets: familyOffsets, autoLabels: showAutoLabels ? autoLabels : undefined }),
    [canvas.nodes, canvas.edges, familyOffsets, showAutoLabels, autoLabels],
  );
}
