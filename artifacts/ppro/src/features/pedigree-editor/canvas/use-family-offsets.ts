import { useMemo } from "react";
import type { CanvasConfig } from "../context/CanvasConfigContext";
import type { CanvasData } from "./types";
import { familyGroups } from "./family-groups";
import { computeFamilyOffsets } from "./family-offsets";

export function useFamilyOffsets(
  { nodes, edges, annotations }: CanvasData,
  config: CanvasConfig,
  showAutoLabels: boolean,
  autoLabels: Map<string, string>,
) {
  const {
    nodeSize, sibshipDropHeight, showGenotypes, genotypeFontSize, genotypeOffset,
    autoLabelFontSize, showAge, ageFontSize,
  } = config;
  const families = useMemo(() => familyGroups(edges), [edges]);
  // Every change below makes a new map. A map is never changed after it is built, so the
  // connector caches can use the map's identity as its key.
  return useMemo(() => computeFamilyOffsets(
    families,
    { nodes, edges, annotations },
    { nodeSize, sibshipDropHeight, showGenotypes, genotypeFontSize, genotypeOffset, autoLabelFontSize, showAge, ageFontSize },
    showAutoLabels,
    autoLabels,
  ), [families, nodes, edges, annotations, nodeSize, showAutoLabels, autoLabels,
    sibshipDropHeight, showGenotypes, genotypeFontSize, genotypeOffset, autoLabelFontSize, showAge, ageFontSize]);
}
