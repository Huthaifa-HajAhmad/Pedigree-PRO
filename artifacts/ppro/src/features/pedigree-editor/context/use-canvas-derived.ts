import { useMemo } from "react";
import type { PedigreeEditorState } from "./types";
import { useGenerationRailEntries } from "./use-generation-rail";
import { buildLegendEntries, findSearchMatches, visibleGenerationRows } from "@/features/pedigree-editor/utils/canvas-summary";
import { computeAutoLabels } from "@/lib/pedigree-labels";
import { validatePedigree } from "@/lib/validate-pedigree";

/** Values worked out from the canvas: labels, validation, search hits, legend and rail. */
export function useCanvasDerived(state: PedigreeEditorState, nodeSize: number) {
  const { nodes, edges } = state.canvas;

  const autoLabels = useMemo(() => computeAutoLabels(nodes, edges), [nodes, edges]);
  const validation = useMemo(() => validatePedigree(state.canvas), [state.canvas]);
  const searchMatches = useMemo(
    () => findSearchMatches(nodes, state.searchQuery, autoLabels),
    [nodes, state.searchQuery, autoLabels],
  );
  const generationRailEntries = useGenerationRailEntries(nodes, edges, state.railX, nodeSize);
  const legendEntries = useMemo(() => buildLegendEntries(nodes, edges), [nodes, edges]);
  const visibleGenRows = useMemo(() => visibleGenerationRows(nodes), [nodes]);

  return { autoLabels, validation, searchMatches, generationRailEntries, legendEntries, visibleGenRows };
}
