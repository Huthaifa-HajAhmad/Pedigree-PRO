import type { CanvasData } from "@/features/pedigree-editor/canvas/types";
import { computeAutoLabels } from "@/lib/pedigree-labels";

/**
 * Writes the automatic labels (such as II:1) into the chart as fixed text. Relatives the interview
 * has not asked about are skipped, because a label would count as information about them.
 */
export function bakeLabels(canvas: CanvasData, { onlyEmpty }: { onlyEmpty: boolean }): CanvasData {
  const labels = computeAutoLabels(canvas.nodes, canvas.edges);
  return {
    ...canvas,
    nodes: canvas.nodes.map((n) =>
      n.isPlaceholder || (onlyEmpty && n.label?.trim()) ? n : { ...n, label: labels.get(n.id) ?? "" },
    ),
  };
}
