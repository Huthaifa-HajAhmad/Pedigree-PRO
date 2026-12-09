import type { PedigreeNode, PedigreeAnnotation } from "./types";
import { computeAnnotationMaxBottom, computeLabelBelowHeight } from "./canvasUtils";
import { nodeMapOf } from "./node-maps";

/**
 * Computes the exact Y coordinate where the bracket relationship line should route horizontally.
 */
export function computeRelationDropY(
  n1: PedigreeNode,
  n2: PedigreeNode,
  intermediateNodes: PedigreeNode[],
  nodes: PedigreeNode[],
  annotations: PedigreeAnnotation[] = [],
  S: number,
  renderOffsets?: Map<string, number>,
  showAutoLabels: boolean = false,
  autoLabels?: Map<string, string>,
  config?: { showGenotypes: boolean; genotypeFontSize: number; genotypeOffset: number }
): number {
  const nodeMap = nodeMapOf(nodes);
  const parentIds = [n1.id, n2.id];
  const intermediateNodeIds = intermediateNodes.map((n) => n.id);

  const maxAnnBottom = computeAnnotationMaxBottom(
    [...parentIds, ...intermediateNodeIds],
    annotations,
    nodeMap,
    S,
    showAutoLabels,
    autoLabels,
    renderOffsets,
    config
  );

  let maxNodeBottom = -Infinity;
  for (const n of [...parentIds.map((id) => nodeMap.get(id)), ...intermediateNodes].filter(Boolean) as PedigreeNode[]) {
    const nOff = renderOffsets?.get(n.id) ?? 0;
    const autoLabel = showAutoLabels ? autoLabels?.get(n.id) : undefined;
    const labelH = computeLabelBelowHeight(n, autoLabel, config);
    const bottom = n.y + nOff + S / 2 + labelH;
    maxNodeBottom = Math.max(maxNodeBottom, bottom);
  }

  const maxBottom = Math.max(maxNodeBottom, maxAnnBottom);
  return maxBottom + 12; // yDrop is 12px below the lowest label/annotation
}
